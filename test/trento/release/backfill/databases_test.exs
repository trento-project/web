# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.DatabasesTest do
  use ExUnit.Case, async: false
  use Trento.DataCase

  import ExUnit.CaptureLog
  import Mox
  import Trento.Factory

  require Trento.Enums.Health, as: Health
  require Trento.SapSystems.Enums.Status, as: Status

  alias Trento.Databases.Database
  alias Trento.Databases.Projections.{DatabaseHealthDetails, DatabaseReadModel}
  alias Trento.Release.Backfill.Databases, as: DatabasesBackfill
  alias Trento.Repo
  alias Trento.Support.HealthValueDetails

  setup :set_mox_from_context
  setup :verify_on_exit!

  setup do
    Logger.put_module_level(DatabasesBackfill, :info)
    task_supervisor = start_supervised!(Task.Supervisor)
    {:ok, task_supervisor: task_supervisor}
  end

  describe "backfill/2" do
    test "returns {:ok, 0} and does not log when no databases require backfill", %{
      task_supervisor: task_supervisor
    } do
      insert(:database, health_details: build(:database_health_details_projection))

      log =
        capture_log(fn ->
          assert {:ok, 0} = DatabasesBackfill.backfill(task_supervisor)
        end)

      refute log =~ "Backfilled the health details"
    end

    test "backfills health details for databases with nil health_details", %{
      task_supervisor: task_supervisor
    } do
      %{id: database1_id} = insert(:database, health_details: nil)
      %{id: database2_id} = insert(:database, health_details: nil)

      instance1 = build(:sap_system_instance, status: Status.green())
      instance2 = build(:sap_system_instance, status: Status.yellow())

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn Database, ^database1_id, :infinity ->
        %Database{
          database_id: database1_id,
          instances: [instance1]
        }
      end)
      |> expect(:aggregate_state, fn Database, ^database2_id, :infinity ->
        %Database{
          database_id: database2_id,
          instances: [instance2]
        }
      end)

      log =
        capture_log(fn ->
          assert {:ok, 2} = DatabasesBackfill.backfill(task_supervisor)
        end)

      assert log =~ "Backfilled the health details of 2 databases"

      assert [
               %DatabaseReadModel{
                 id: ^database1_id,
                 health_details: %DatabaseHealthDetails{
                   instances_health: %HealthValueDetails{value: Health.passing()}
                 }
               },
               %DatabaseReadModel{
                 id: ^database2_id,
                 health_details: %DatabaseHealthDetails{
                   instances_health: %HealthValueDetails{value: Health.warning()}
                 }
               }
             ] =
               Repo.all(
                 from d in DatabaseReadModel,
                   where: d.id in ^[database1_id, database2_id],
                   order_by: [asc: d.inserted_at, asc: d.id]
               )
    end

    test "skips databases that fail to load aggregate", %{task_supervisor: task_supervisor} do
      %{id: failing_database_id} = insert(:database, health_details: nil)
      %{id: successful_database_id} = insert(:database, health_details: nil)

      instance = build(:sap_system_instance, status: Status.green())

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn Database, ^failing_database_id, :infinity ->
        exit(:unexpected_failure)
      end)
      |> expect(:aggregate_state, fn Database, ^successful_database_id, :infinity ->
        %Database{
          database_id: successful_database_id,
          instances: [instance]
        }
      end)

      capture_log(fn ->
        assert {:ok, 1} = DatabasesBackfill.backfill(task_supervisor)
      end)

      assert is_nil(Repo.get!(DatabaseReadModel, failing_database_id).health_details)
      refute is_nil(Repo.get!(DatabaseReadModel, successful_database_id).health_details)
    end
  end
end
