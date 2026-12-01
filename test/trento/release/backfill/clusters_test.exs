# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.ClustersTest do
  use ExUnit.Case, async: false
  use Trento.DataCase

  import ExUnit.CaptureLog
  import Mox
  import Trento.Factory

  require Trento.Clusters.Enums.ClusterType, as: ClusterType
  require Trento.Enums.Health, as: Health

  alias Trento.Clusters.Cluster

  alias Trento.Clusters.Projections.{
    AscsErsClusterHealthDetails,
    ClusterReadModel,
    HanaClusterHealthDetails
  }

  alias Trento.Clusters.ValueObjects.AscsErsClusterHealthDetails,
    as: AscsErsClusterHealthDetailsValueObject

  alias Trento.Clusters.ValueObjects.HanaClusterHealthDetails,
    as: HanaClusterHealthDetailsValueObject

  alias Trento.Release.Backfill.Clusters, as: ClustersBackfill
  alias Trento.Repo
  alias Trento.Support.HealthValueDetails

  setup :set_mox_from_context
  setup :verify_on_exit!

  setup do
    Logger.put_module_level(ClustersBackfill, :info)
    task_supervisor = start_supervised!(Task.Supervisor)
    {:ok, task_supervisor: task_supervisor}
  end

  describe "backfill/2" do
    test "returns {:ok, 0} and does not log when no clusters require backfill", %{
      task_supervisor: task_supervisor
    } do
      :cluster
      |> build()
      |> cluster_make_hana()
      |> insert()

      log =
        capture_log(fn ->
          assert {:ok, 0} = ClustersBackfill.backfill(task_supervisor)
        end)

      refute log =~ "Backfilled the health details"
    end

    test "ignores clusters with :unknown and :hana_ascs_ers types", %{
      task_supervisor: task_supervisor
    } do
      insert(:cluster, type: ClusterType.unknown(), health_details: nil)
      insert(:cluster, type: ClusterType.hana_ascs_ers(), health_details: nil)

      log =
        capture_log(fn ->
          assert {:ok, 0} = ClustersBackfill.backfill(task_supervisor)
        end)

      refute log =~ "Backfilled the health details"
    end

    test "backfills health details for HANA and ASCS/ERS clusters with aggregate health details",
         %{
           task_supervisor: task_supervisor
         } do
      %{id: hana_cluster_id, type: hana_cluster_type} =
        :cluster
        |> build()
        |> cluster_make_hana(health_details: nil)
        |> insert()

      %{id: ascs_cluster_id} =
        :cluster
        |> build()
        |> cluster_make_ascs_ers(health_details: nil)
        |> insert()

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn Cluster, ^hana_cluster_id, :infinity ->
        %Cluster{
          cluster_id: hana_cluster_id,
          type: hana_cluster_type,
          health_details: %HanaClusterHealthDetailsValueObject{
            checks_health: Health.passing(),
            sbd_health: Health.warning(),
            replication_health: Health.critical()
          }
        }
      end)
      |> expect(:aggregate_state, fn Cluster, ^ascs_cluster_id, :infinity ->
        %Cluster{
          cluster_id: ascs_cluster_id,
          type: ClusterType.ascs_ers(),
          health_details: %AscsErsClusterHealthDetailsValueObject{
            checks_health: Health.passing(),
            sbd_health: Health.passing(),
            distributed_health: Health.warning()
          }
        }
      end)

      log =
        capture_log(fn ->
          assert {:ok, 2} = ClustersBackfill.backfill(task_supervisor)
        end)

      assert log =~ "Backfilled the health details of 2 clusters"

      assert [
               %ClusterReadModel{
                 id: ^hana_cluster_id,
                 health_details: %HanaClusterHealthDetails{
                   checks_health: %HealthValueDetails{value: Health.passing()},
                   sbd_health: %HealthValueDetails{value: Health.warning()},
                   replication_health: %HealthValueDetails{value: Health.critical()}
                 }
               },
               %ClusterReadModel{
                 id: ^ascs_cluster_id,
                 health_details: %AscsErsClusterHealthDetails{
                   checks_health: %HealthValueDetails{value: Health.passing()},
                   sbd_health: %HealthValueDetails{value: Health.passing()},
                   distributed_health: %HealthValueDetails{value: Health.warning()}
                 }
               }
             ] =
               Repo.all(
                 from c in ClusterReadModel,
                   where: c.id in ^[hana_cluster_id, ascs_cluster_id],
                   order_by: [asc: c.inserted_at, asc: c.id]
               )
    end

    test "populates default health details when aggregate health_details is nil", %{
      task_supervisor: task_supervisor
    } do
      %{id: hana_cluster_id, type: hana_cluster_type} =
        :cluster
        |> build()
        |> cluster_make_hana(health_details: nil)
        |> insert()

      %{id: ascs_cluster_id} =
        :cluster
        |> build()
        |> cluster_make_ascs_ers(health_details: nil)
        |> insert()

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn Cluster, ^hana_cluster_id, :infinity ->
        %Cluster{
          cluster_id: hana_cluster_id,
          type: hana_cluster_type,
          health_details: nil
        }
      end)
      |> expect(:aggregate_state, fn Cluster, ^ascs_cluster_id, :infinity ->
        %Cluster{
          cluster_id: ascs_cluster_id,
          type: ClusterType.ascs_ers(),
          health_details: nil
        }
      end)

      log =
        capture_log(fn ->
          assert {:ok, 2} = ClustersBackfill.backfill(task_supervisor)
        end)

      assert log =~ "Backfilled the health details of 2 clusters"

      assert [
               %ClusterReadModel{
                 id: ^hana_cluster_id,
                 health_details: %HanaClusterHealthDetails{
                   checks_health: %HealthValueDetails{value: Health.unknown()},
                   sbd_health: %HealthValueDetails{value: Health.unknown()},
                   replication_health: %HealthValueDetails{value: Health.unknown()}
                 }
               },
               %ClusterReadModel{
                 id: ^ascs_cluster_id,
                 health_details: %AscsErsClusterHealthDetails{
                   checks_health: %HealthValueDetails{value: Health.unknown()},
                   sbd_health: %HealthValueDetails{value: Health.unknown()},
                   distributed_health: %HealthValueDetails{value: Health.unknown()}
                 }
               }
             ] =
               Repo.all(
                 from c in ClusterReadModel,
                   where: c.id in ^[hana_cluster_id, ascs_cluster_id],
                   order_by: [asc: c.inserted_at, asc: c.id]
               )
    end

    test "skips clusters that fail to load aggregate", %{task_supervisor: task_supervisor} do
      %{id: failing_cluster_id} =
        :cluster
        |> build()
        |> cluster_make_hana(health_details: nil)
        |> insert()

      %{id: successful_cluster_id} =
        :cluster
        |> build()
        |> cluster_make_ascs_ers(health_details: nil)
        |> insert()

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn Cluster, ^failing_cluster_id, :infinity ->
        exit(:unexpected_failure)
      end)
      |> expect(:aggregate_state, fn Cluster, ^successful_cluster_id, :infinity ->
        %Cluster{
          cluster_id: successful_cluster_id,
          type: ClusterType.ascs_ers(),
          health_details: nil
        }
      end)

      capture_log(fn ->
        assert {:ok, 1} = ClustersBackfill.backfill(task_supervisor)
      end)

      assert is_nil(Repo.get!(ClusterReadModel, failing_cluster_id).health_details)
      refute is_nil(Repo.get!(ClusterReadModel, successful_cluster_id).health_details)
    end
  end
end
