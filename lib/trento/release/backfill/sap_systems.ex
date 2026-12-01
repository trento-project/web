# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.SapSystems do
  @moduledoc """
  Backfills health details into the read model for SAP systems from the aggregate state.
  """

  require Logger

  import Ecto.Query
  import Trento.Release.Backfill.Helper

  alias Trento.Repo
  alias Trento.SapSystems.Projections.{SapSystemHealthDetails, SapSystemReadModel}
  alias Trento.SapSystems.SapSystem
  alias Trento.Services.HealthService
  alias Trento.Support.HealthValueDetails

  @spec backfill(pid(), keyword()) :: {:ok, non_neg_integer()}
  def backfill(task_supervisor, opts \\ []) do
    timeout = Keyword.get(opts, :timeout, default_timeout())

    query = from(s in SapSystemReadModel, where: is_nil(s.health_details))

    case Repo.all(query) do
      [] ->
        {:ok, 0}

      sap_systems ->
        backfilled =
          Enum.reduce(
            sap_systems,
            0,
            &try_backfill_sap_system(&1, &2, task_supervisor, timeout)
          )

        Logger.info("Backfilled the health details of #{backfilled} SAP systems")
        {:ok, backfilled}
    end
  end

  defp try_backfill_sap_system(sap_system, count, task_supervisor, timeout) do
    case load_aggregate_isolated(task_supervisor, SapSystem, sap_system.id, timeout) do
      {:ok, %SapSystem{} = aggregate} ->
        backfill_sap_system(sap_system, aggregate)
        count + 1

      :error ->
        count
    end
  end

  defp backfill_sap_system(
         sap_system,
         %SapSystem{instances: instances, database_health: database_health}
       ) do
    sap_system
    |> Ecto.Changeset.change(
      health_details: to_health_details_projection(instances, database_health)
    )
    |> Repo.update!()
  end

  defp to_health_details_projection(instances, database_health) do
    %SapSystemHealthDetails{
      instances_health: %HealthValueDetails{
        value: HealthService.compute_instances_health(instances)
      },
      database_health: %HealthValueDetails{
        value: database_health
      }
    }
  end
end
