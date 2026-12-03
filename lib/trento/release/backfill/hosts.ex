# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.Hosts do
  @moduledoc """
  Backfills health details into the read model for hosts from the aggregate state.
  """

  require Logger
  require Trento.Enums.Health, as: Health
  require Trento.SoftwareUpdates.Enums.SoftwareUpdatesHealth, as: SoftwareUpdatesHealth

  import Ecto.Query
  import Trento.Release.Backfill.Helper

  alias Trento.Hosts.Host
  alias Trento.Hosts.Projections.{HostHealthDetails, HostReadModel}
  alias Trento.Hosts.ValueObjects.HealthDetails
  alias Trento.Repo
  alias Trento.Support.HealthValueDetails

  @spec backfill(pid(), keyword()) :: {:ok, non_neg_integer()}
  def backfill(task_supervisor, opts \\ []) do
    timeout = Keyword.get(opts, :timeout, default_timeout())

    query = from(h in HostReadModel, where: is_nil(h.health_details))

    case Repo.all(query) do
      [] ->
        {:ok, 0}

      hosts ->
        backfilled = Enum.reduce(hosts, 0, &try_backfill_host(&1, &2, task_supervisor, timeout))

        Logger.info("Backfilled the health details of #{backfilled} hosts")
        {:ok, backfilled}
    end
  end

  defp try_backfill_host(host, count, task_supervisor, timeout) do
    case load_aggregate_isolated(task_supervisor, Host, host.id, timeout) do
      {:ok, %Host{health_details: aggregate_health_details}} ->
        backfill_host(host, aggregate_health_details)
        count + 1

      :error ->
        count
    end
  end

  defp backfill_host(host, aggregate_health_details) do
    host
    |> Ecto.Changeset.change(
      health_details: to_health_details_projection(aggregate_health_details)
    )
    |> Repo.update!()
  end

  defp to_health_details_projection(%HealthDetails{} = health_details) do
    {software_updates_value, software_updates_reason} =
      case health_details.software_updates_discovery_health do
        SoftwareUpdatesHealth.not_set() -> {Health.unknown(), "not_set"}
        val -> {val, ""}
      end

    %HostHealthDetails{
      checks_health: %HealthValueDetails{
        value: health_details.checks_health
      },
      saptune_health: %HealthValueDetails{
        value: health_details.saptune_health
      },
      software_updates_discovery_health: %HealthValueDetails{
        value: software_updates_value,
        reason: software_updates_reason
      }
    }
  end
end
