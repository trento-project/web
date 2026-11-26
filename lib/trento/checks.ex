# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Checks do
  @moduledoc """
  Periodic checks executions of the hosts and clusters.
  """

  import Ecto.Query, only: [dynamic: 2, from: 2, select: 3, where: 2, where: 3]

  alias Trento.Checks.{ChecksExecutionRequest, Frequency, TargetSettings}
  alias Trento.Checks.Enums.TargetType
  alias Trento.Clusters
  alias Trento.Clusters.Projections.ClusterReadModel
  alias Trento.Hosts
  alias Trento.Hosts.Projections.HostReadModel
  alias Trento.Repo
  alias Trento.Settings
  alias Trento.Settings.ChecksFrequencySettings
  alias Trento.Support.DateService

  require Logger

  # The jobs run every minute, a little earlier or later each time. Without a tolerance,
  # every 5 minutes could turn into every 6 minutes.
  @due_tolerance_seconds 30

  @doc """
  Requests a checks execution for the registered hosts, or checkable clusters, with selected
  checks that were never requested or were last requested at least one checks frequency ago.
  Nothing is requested while the periodic checks are disabled. A failed request is logged and
  retried at the next call.
  """
  @spec request_due_executions(TargetType.t(), module()) :: :ok
  def request_due_executions(target_type, date_service \\ DateService) do
    {:ok, settings} = Settings.get_checks_frequency_settings()

    request_due_executions(target_type, settings, date_service)
  end

  @doc """
  Deletes the requests of the hosts and clusters that are deregistered or removed, and
  returns how many it deleted. The requests made since it started are kept, because their
  target was restored in the meantime.
  """
  @spec delete_stale_execution_requests(module()) :: non_neg_integer()
  def delete_stale_execution_requests(date_service \\ DateService) do
    started_at = date_service.utc_now()

    {deleted, _} =
      ChecksExecutionRequest
      |> where(^stale_target())
      |> where([r], r.last_requested_at < ^started_at)
      |> Repo.delete_all()

    deleted
  end

  @doc """
  Deletes the checks frequency settings of the hosts and clusters that are deregistered or
  removed, and returns how many it deleted. The settings stored since it started are kept,
  because their target was restored in the meantime.
  """
  @spec delete_stale_target_settings(module()) :: non_neg_integer()
  def delete_stale_target_settings(date_service \\ DateService) do
    started_at = date_service.utc_now()

    {deleted, _} =
      TargetSettings
      |> where(^stale_target())
      |> where([s], s.updated_at < ^started_at)
      |> Repo.delete_all()

    deleted
  end

  @doc """
  Returns the checks frequency settings of a host or cluster, or nil when it uses the global ones.
  """
  @spec get_target_settings(TargetType.t(), String.t()) :: TargetSettings.t() | nil
  def get_target_settings(target_type, target_id),
    do: Repo.get_by(TargetSettings, target_type: target_type, target_id: target_id)

  @doc """
  Stores the checks frequency settings of a host or cluster, replacing the previous ones.
  """
  @spec put_target_settings(TargetType.t(), String.t(), map()) ::
          {:ok, TargetSettings.t()} | {:error, Ecto.Changeset.t()}
  def put_target_settings(target_type, target_id, attrs) do
    %TargetSettings{target_id: target_id, target_type: target_type}
    |> TargetSettings.changeset(attrs)
    |> Repo.insert(
      on_conflict: {:replace, [:enabled, :frequency, :updated_at]},
      conflict_target: [:target_id, :target_type],
      returning: true
    )
  end

  @doc """
  Deletes the checks frequency settings of a host or cluster, so that it uses the global ones.

  ## Options

    * `:changed_before` - deletes the settings only if they did not change since this time,
      keeping the ones stored afterwards
  """
  @spec delete_target_settings(TargetType.t(), String.t(), changed_before: DateTime.t()) ::
          :ok
  def delete_target_settings(target_type, target_id, opts \\ []) do
    query =
      where(TargetSettings, [s], s.target_type == ^target_type and s.target_id == ^target_id)

    # The DELETE itself checks the time, not a read before it. With a read first, settings
    # saved between the read and the delete would be deleted as well.
    query =
      case Keyword.fetch(opts, :changed_before) do
        {:ok, changed_before} -> where(query, [s], s.updated_at < ^changed_before)
        :error -> query
      end

    Repo.delete_all(query)

    :ok
  end

  @doc """
  The settings in use for a target: its own, or else the global ones.
  """
  @spec effective_settings(TargetSettings.t() | nil, ChecksFrequencySettings.t()) :: %{
          enabled: boolean(),
          frequency: Frequency.t() | nil
        }
  def effective_settings(%TargetSettings{enabled: enabled, frequency: frequency}, _global),
    do: %{enabled: enabled, frequency: frequency}

  def effective_settings(nil, %ChecksFrequencySettings{enabled: enabled, frequency: frequency}),
    do: %{enabled: enabled, frequency: frequency}

  @doc """
  When the checks of a target are due, given its effective settings and the time of its
  last periodic request: nil when they do not run periodically, :now when the target was
  never requested.
  """
  @spec due_at(%{enabled: boolean(), frequency: Frequency.t() | nil}, DateTime.t() | nil) ::
          DateTime.t() | :now | nil
  def due_at(%{enabled: false}, _last_requested_at), do: nil
  def due_at(%{frequency: nil}, _last_requested_at), do: nil
  def due_at(_effective, nil), do: :now

  def due_at(%{frequency: frequency}, last_requested_at),
    do:
      DateTime.add(
        last_requested_at,
        Frequency.to_minutes(frequency) * 60 - @due_tolerance_seconds
      )

  @doc """
  Whether the checks are due at the given time.
  """
  @spec due?(DateTime.t() | :now | nil, DateTime.t()) :: boolean()
  def due?(nil, _now), do: false
  def due?(:now, _now), do: true
  def due?(due_at, now), do: DateTime.compare(due_at, now) != :gt

  @doc """
  The next periodic execution: the first full minute, when the jobs run, at or after the
  due time, or nil when the checks do not run periodically.
  """
  @spec next_execution_at(DateTime.t() | :now | nil, DateTime.t()) :: DateTime.t() | nil
  def next_execution_at(nil, _now), do: nil
  def next_execution_at(:now, now), do: next_full_minute(now)

  def next_execution_at(due_at, now) do
    case DateTime.compare(due_at, now) do
      :gt -> next_full_minute(due_at)
      _ -> next_full_minute(now)
    end
  end

  defp next_full_minute(%DateTime{second: 0, microsecond: {0, _}} = time), do: time

  defp next_full_minute(%DateTime{microsecond: {_, precision}} = time),
    do: DateTime.add(%DateTime{time | second: 0, microsecond: {0, precision}}, 60)

  defp request_due_executions(_target_type, %ChecksFrequencySettings{enabled: false}, _),
    do: :ok

  defp request_due_executions(
         target_type,
         %ChecksFrequencySettings{enabled: true, frequency: frequency},
         date_service
       ) do
    requested_before =
      DateTime.add(
        date_service.utc_now(),
        @due_tolerance_seconds - Frequency.to_minutes(frequency) * 60
      )

    target_type
    |> due_targets(requested_before)
    |> Enum.each(&request_execution(target_type, &1, date_service))
  end

  defp due_targets(:host, requested_before) do
    HostReadModel
    |> due(requested_before)
    |> select([h], h.id)
    |> Repo.all()
  end

  defp due_targets(:cluster, requested_before) do
    ClusterReadModel
    |> due(requested_before)
    |> where([c], c.type in ^Clusters.checkable_cluster_types())
    |> where([c], c.id in subquery(clusters_with_registered_hosts()))
    |> select([c], c.id)
    |> Repo.all()
  end

  defp clusters_with_registered_hosts,
    do: from(h in HostReadModel, where: is_nil(h.deregistered_at), select: h.cluster_id)

  # Registered targets with selected checks, never requested or last requested before the
  # given time
  defp due(read_model, requested_before) do
    from t in read_model,
      left_join: r in ChecksExecutionRequest,
      on: r.target_id == t.id,
      where:
        is_nil(t.deregistered_at) and t.selected_checks != ^[] and
          (is_nil(r.last_requested_at) or r.last_requested_at <= ^requested_before)
  end

  defp request_execution(target_type, target_id, date_service) do
    case request_checks_execution(target_type, target_id) do
      :ok ->
        Repo.insert!(
          %ChecksExecutionRequest{
            target_id: target_id,
            target_type: target_type,
            last_requested_at: date_service.utc_now()
          },
          on_conflict: {:replace, [:last_requested_at, :updated_at]},
          conflict_target: :target_id
        )

      {:error, reason} ->
        Logger.error(
          "Failed to request checks execution, #{target_type}: #{target_id}, " <>
            "reason: #{inspect(reason)}"
        )
    end
  end

  defp request_checks_execution(:host, host_id), do: Hosts.request_checks_execution(host_id)

  defp request_checks_execution(:cluster, cluster_id),
    do: Clusters.request_checks_execution(cluster_id)

  # The rows of the hosts and clusters that are deregistered or removed
  defp stale_target do
    # get_all_hosts() and get_all_clusters() return all non deregistered entries
    host_ids = Enum.map(Hosts.get_all_hosts(), & &1.id)
    cluster_ids = Enum.map(Clusters.get_all_clusters(), & &1.id)

    dynamic(
      [t],
      (t.target_type == ^:host and t.target_id not in ^host_ids) or
        (t.target_type == ^:cluster and t.target_id not in ^cluster_ids)
    )
  end
end
