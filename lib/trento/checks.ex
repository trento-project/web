# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Checks do
  @moduledoc """
  Periodic checks executions of the hosts and clusters.
  """

  import Ecto.Query, only: [dynamic: 2, join: 5, select: 3, where: 2, where: 3]

  alias Trento.Checks.{ChecksExecutionRequest, Events, Frequency, TargetSettings}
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

  @type effective_settings ::
          %{enabled: true, frequency: Frequency.t()}
          | %{enabled: false, frequency: Frequency.t() | nil}

  @doc """
  Requests a checks execution for the registered hosts, or checkable clusters, with selected
  checks that are due by their effective settings: their own, or else the global ones. A
  target is due when it was never requested or one frequency passed since the minute of its
  last request. Targets whose effective settings are disabled are skipped. A failed request
  is logged and retried at the next call.

  The due decision uses the minute the job starts, on the app clock. A job starts once the app
  clock reached the minute that Oban cron matched, so it does not request the checks before
  the next execution shown to the users, and a job that starts late still requests the checks
  that became due while it waited. The `scheduled_at` of the job is not used: Oban stamps it
  with the database clock, and a database clock ahead of the app would request the checks
  early.
  """
  @spec request_due_executions(TargetType.t(), module()) :: :ok
  def request_due_executions(target_type, date_service \\ DateService) do
    {:ok, global} = Settings.get_checks_frequency_settings()
    tick = full_minute(date_service.utc_now())

    target_type
    |> candidates(global.enabled)
    |> Enum.filter(fn {_target_id, target_settings, last_requested_at} ->
      target_settings
      |> effective_settings(global)
      |> due_at(last_requested_at)
      |> due?(tick)
    end)
    |> Enum.each(fn {target_id, _, _} ->
      request_execution(target_type, target_id, date_service)
    end)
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
  Subscribes the calling process to the events of the periodic checks executions and of
  the checks frequency of the targets, see `Trento.Checks.Events`.
  """
  @spec subscribe_to_events() :: :ok | {:error, term()}
  defdelegate subscribe_to_events, to: Events, as: :subscribe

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
  @spec effective_settings(TargetSettings.t() | nil, ChecksFrequencySettings.t()) ::
          effective_settings()
  def effective_settings(%TargetSettings{enabled: enabled, frequency: frequency}, _global),
    do: %{enabled: enabled, frequency: frequency}

  def effective_settings(nil, %ChecksFrequencySettings{enabled: enabled, frequency: frequency}),
    do: %{enabled: enabled, frequency: frequency}

  @type checks_schedule :: %{
          enabled: boolean(),
          frequency: Frequency.t() | nil,
          global: boolean(),
          next_execution_at: DateTime.t() | nil,
          due: boolean()
        }

  @doc """
  The checks schedule of a registered host or cluster: the settings in use, whether they
  are the global ones, its next execution, and whether its checks are due. The next
  execution is nil when the target is not checked periodically.

  The checks are due when the run of the current minute requests them, but they are not
  requested yet: that run starts late, or its request failed. They then run at the next
  execution, or earlier when a late run starts.
  """
  @spec get_checks_schedule(TargetType.t(), String.t(), module()) ::
          {:ok, checks_schedule()} | {:error, :not_found}
  def get_checks_schedule(target_type, target_id, date_service \\ DateService) do
    with :ok <- ensure_registered(target_type, target_id) do
      override = get_target_settings(target_type, target_id)

      {:ok, checks_schedule(target_type, target_id, override, date_service)}
    end
  end

  @doc """
  Stores the own checks schedule of a registered host or cluster, replacing the previous
  one, publishes the change and returns its checks schedule.
  """
  @spec put_checks_schedule(TargetType.t(), String.t(), map(), module()) ::
          {:ok, checks_schedule()} | {:error, :not_found} | {:error, Ecto.Changeset.t()}
  def put_checks_schedule(target_type, target_id, attrs, date_service \\ DateService) do
    with :ok <- ensure_registered(target_type, target_id),
         {:ok, settings} <- put_target_settings(target_type, target_id, attrs) do
      Events.broadcast_checks_frequency_updated(target_type, target_id)

      {:ok, checks_schedule(target_type, target_id, settings, date_service)}
    end
  end

  @doc """
  Deletes the own checks schedule of a registered host or cluster, so that it follows the
  global settings, and publishes the change.
  """
  @spec delete_checks_schedule(TargetType.t(), String.t()) :: :ok | {:error, :not_found}
  def delete_checks_schedule(target_type, target_id) do
    with :ok <- ensure_registered(target_type, target_id),
         :ok <- delete_target_settings(target_type, target_id) do
      Events.broadcast_checks_frequency_updated(target_type, target_id)
    end
  end

  @doc """
  When the checks of a target are due, given its effective settings and the time of its
  last periodic request: one frequency after the minute of that request, nil when they do
  not run periodically, :now when the target was never requested. Counting from the minute
  keeps the cadence of a target requested late in that minute.
  """
  @spec due_at(effective_settings(), DateTime.t() | nil) :: DateTime.t() | :now | nil
  def due_at(%{enabled: false}, _last_requested_at), do: nil
  def due_at(_effective, nil), do: :now

  def due_at(%{frequency: frequency}, last_requested_at),
    do: DateTime.add(full_minute(last_requested_at), Frequency.to_minutes(frequency), :minute)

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

  defp full_minute(%DateTime{microsecond: {_, precision}} = time),
    do: %DateTime{time | second: 0, microsecond: {0, precision}}

  # The targets whose checks can run, each with its own settings and the time of its last
  # periodic request. The targets with disabled settings, their own or else the global ones,
  # are not loaded.
  defp candidates(target_type, global_enabled) do
    target_type
    |> eligible_targets()
    |> join(:left, [t], s in TargetSettings,
      as: :settings,
      on: s.target_type == ^target_type and s.target_id == t.id
    )
    |> join(:left, [t], r in ChecksExecutionRequest,
      as: :request,
      on: r.target_type == ^target_type and r.target_id == t.id
    )
    |> where([settings: s], s.enabled or (is_nil(s.target_id) and ^global_enabled))
    |> select([t, settings: s, request: r], {t.id, s, r.last_requested_at})
    |> Repo.all()
  end

  # Registered targets with selected checks. A cluster also has a checkable type and a
  # registered host
  defp eligible_targets(:host), do: registered_with_selected_checks(HostReadModel)

  defp eligible_targets(:cluster) do
    ClusterReadModel
    |> registered_with_selected_checks()
    |> where([c], c.type in ^Clusters.checkable_cluster_types())
    |> where([c], c.id in subquery(clusters_with_registered_hosts()))
  end

  defp registered_with_selected_checks(read_model),
    do: where(read_model, [t], is_nil(t.deregistered_at) and t.selected_checks != ^[])

  defp clusters_with_registered_hosts do
    HostReadModel
    |> where([h], is_nil(h.deregistered_at))
    |> select([h], h.cluster_id)
  end

  defp request_execution(target_type, target_id, date_service) do
    case request_checks_execution(target_type, target_id) do
      :ok ->
        requested_at = date_service.utc_now()

        Repo.insert!(
          %ChecksExecutionRequest{
            target_id: target_id,
            target_type: target_type,
            last_requested_at: requested_at
          },
          on_conflict: {:replace, [:last_requested_at, :updated_at]},
          conflict_target: [:target_id, :target_type]
        )

        Events.broadcast_execution_requested(target_type, target_id, requested_at)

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

  defp ensure_registered(target_type, target_id) do
    if registered?(target_type, target_id), do: :ok, else: {:error, :not_found}
  end

  defp registered?(:host, target_id), do: Hosts.registered?(target_id)

  defp registered?(:cluster, target_id), do: Clusters.registered?(target_id)

  defp checks_schedule(target_type, target_id, override, date_service) do
    {:ok, global} = Settings.get_checks_frequency_settings()
    effective = effective_settings(override, global)
    now = date_service.utc_now()

    due_at =
      if eligible?(target_type, target_id) do
        due_at(effective, last_requested_at(target_type, target_id))
      end

    %{
      enabled: effective.enabled,
      frequency: effective.frequency,
      global: is_nil(override),
      next_execution_at: next_execution_at(due_at, now),
      due: due?(due_at, full_minute(now))
    }
  end

  defp last_requested_at(target_type, target_id) do
    case Repo.get_by(ChecksExecutionRequest, target_type: target_type, target_id: target_id) do
      %ChecksExecutionRequest{last_requested_at: last_requested_at} -> last_requested_at
      nil -> nil
    end
  end

  defp eligible?(target_type, target_id) do
    target_type
    |> eligible_targets()
    |> where([t], t.id == ^target_id)
    |> Repo.exists?()
  end

  defp next_full_minute(%DateTime{second: 0, microsecond: {0, _}} = time), do: time

  defp next_full_minute(%DateTime{microsecond: {_, precision}} = time),
    do: DateTime.add(%DateTime{time | second: 0, microsecond: {0, precision}}, 60)
end
