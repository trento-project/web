# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.Clusters do
  @moduledoc """
  Backfills health details into the read model for clusters from the aggregate state.
  """

  require Logger
  require Trento.Clusters.Enums.ClusterType, as: ClusterType
  require Trento.Enums.Health, as: Health

  import Ecto.Query
  import Trento.Release.Backfill.Helper

  alias Trento.Clusters.Cluster

  alias Trento.Clusters.Projections.AscsErsClusterHealthDetails,
    as: AscsErsClusterHealthDetailsProjection

  alias Trento.Clusters.Projections.ClusterReadModel

  alias Trento.Clusters.Projections.HanaClusterHealthDetails,
    as: HanaClusterHealthDetailsProjection

  alias Trento.Clusters.ValueObjects.{AscsErsClusterHealthDetails, HanaClusterHealthDetails}
  alias Trento.Repo
  alias Trento.Support.HealthValueDetails

  @spec backfill(pid(), keyword()) :: {:ok, non_neg_integer()}
  def backfill(task_supervisor, opts \\ []) do
    timeout = Keyword.get(opts, :timeout, default_timeout())
    excluded_cluster_types = [ClusterType.unknown(), ClusterType.hana_ascs_ers()]

    query =
      from(c in ClusterReadModel,
        where: is_nil(c.health_details) and c.type not in ^excluded_cluster_types
      )

    case Repo.all(query) do
      [] ->
        {:ok, 0}

      clusters ->
        backfilled =
          Enum.reduce(clusters, 0, &try_backfill_cluster(&1, &2, task_supervisor, timeout))

        Logger.info("Backfilled the health details of #{backfilled} clusters")
        {:ok, backfilled}
    end
  end

  defp try_backfill_cluster(cluster, count, task_supervisor, timeout) do
    case load_aggregate_isolated(task_supervisor, Cluster, cluster.id, timeout) do
      {:ok, %Cluster{health_details: aggregate_health_details}} ->
        backfill_cluster(cluster, aggregate_health_details)
        count + 1

      :error ->
        count
    end
  end

  defp backfill_cluster(%ClusterReadModel{type: type} = cluster, aggregate_health_details) do
    cluster
    |> Ecto.Changeset.change(
      health_details: to_health_details_projection(type, aggregate_health_details)
    )
    |> Repo.update!()
  end

  # Clusters could be registered as :unknown at first and then their
  # type could change with ClusterDetailsUpdated event. However, this
  # event leaves the health_details as nil in the aggregate and thus
  # the nil check in these clauses.
  defp to_health_details_projection(type, nil)
       when type in [ClusterType.hana_scale_up(), ClusterType.hana_scale_out()] do
    %HanaClusterHealthDetailsProjection{
      checks_health: %HealthValueDetails{value: Health.unknown()},
      sbd_health: %HealthValueDetails{value: Health.unknown()},
      replication_health: %HealthValueDetails{value: Health.unknown()}
    }
  end

  defp to_health_details_projection(ClusterType.ascs_ers(), nil) do
    %AscsErsClusterHealthDetailsProjection{
      checks_health: %HealthValueDetails{value: Health.unknown()},
      sbd_health: %HealthValueDetails{value: Health.unknown()},
      distributed_health: %HealthValueDetails{value: Health.unknown()}
    }
  end

  defp to_health_details_projection(type, %HanaClusterHealthDetails{} = health_details)
       when type in [ClusterType.hana_scale_up(), ClusterType.hana_scale_out()] do
    struct!(HanaClusterHealthDetailsProjection, wrap_health_values(health_details))
  end

  defp to_health_details_projection(
         ClusterType.ascs_ers(),
         %AscsErsClusterHealthDetails{} = health_details
       ) do
    struct!(AscsErsClusterHealthDetailsProjection, wrap_health_values(health_details))
  end

  defp to_health_details_projection(_type, _aggregate_health_details), do: nil

  defp wrap_health_values(health_details) do
    health_details
    |> Map.from_struct()
    |> Map.new(fn {key, value} -> {key, %HealthValueDetails{value: value}} end)
  end
end
