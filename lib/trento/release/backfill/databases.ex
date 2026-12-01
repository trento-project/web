# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.Databases do
  @moduledoc """
  Backfills health details into the read model for databases from the aggregate state.
  """

  require Logger

  import Ecto.Query
  import Trento.Release.Backfill.Helper

  alias Trento.Databases.Database
  alias Trento.Databases.Projections.{DatabaseHealthDetails, DatabaseReadModel}
  alias Trento.Repo
  alias Trento.Services.HealthService
  alias Trento.Support.HealthValueDetails

  @spec backfill(pid(), keyword()) :: {:ok, non_neg_integer()}
  def backfill(task_supervisor, opts \\ []) do
    timeout = Keyword.get(opts, :timeout, default_timeout())

    query = from(d in DatabaseReadModel, where: is_nil(d.health_details))

    case Repo.all(query) do
      [] ->
        {:ok, 0}

      databases ->
        backfilled =
          Enum.reduce(databases, 0, &try_backfill_database(&1, &2, task_supervisor, timeout))

        Logger.info("Backfilled the health details of #{backfilled} databases")
        {:ok, backfilled}
    end
  end

  defp try_backfill_database(database, count, task_supervisor, timeout) do
    case load_aggregate_isolated(task_supervisor, Database, database.id, timeout) do
      {:ok, %Database{instances: instances}} ->
        backfill_database(database, instances)
        count + 1

      :error ->
        count
    end
  end

  defp backfill_database(database, instances) do
    database
    |> Ecto.Changeset.change(health_details: to_health_details_projection(instances))
    |> Repo.update!()
  end

  defp to_health_details_projection(instances) do
    %DatabaseHealthDetails{
      instances_health: %HealthValueDetails{
        value: HealthService.compute_instances_health(instances)
      }
    }
  end
end
