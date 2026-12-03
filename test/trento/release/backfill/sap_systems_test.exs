# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.SapSystemsTest do
  use ExUnit.Case, async: false
  use Trento.DataCase

  import ExUnit.CaptureLog
  import Mox
  import Trento.Factory

  require Trento.Enums.Health, as: Health
  require Trento.SapSystems.Enums.Status, as: Status

  alias Trento.Release.Backfill.SapSystems, as: SapSystemsBackfill
  alias Trento.Repo
  alias Trento.SapSystems.Projections.{SapSystemHealthDetails, SapSystemReadModel}
  alias Trento.SapSystems.SapSystem
  alias Trento.Support.HealthValueDetails

  setup :set_mox_from_context
  setup :verify_on_exit!

  setup do
    Logger.put_module_level(SapSystemsBackfill, :info)
    task_supervisor = start_supervised!(Task.Supervisor)
    {:ok, task_supervisor: task_supervisor}
  end

  describe "backfill/2" do
    test "returns {:ok, 0} and does not log when no SAP systems require backfill", %{
      task_supervisor: task_supervisor
    } do
      insert(:sap_system, health_details: build(:sap_system_health_details_projection))

      log =
        capture_log(fn ->
          assert {:ok, 0} = SapSystemsBackfill.backfill(task_supervisor)
        end)

      refute log =~ "Backfilled the health details"
    end

    test "backfills health details for SAP systems with nil health_details", %{
      task_supervisor: task_supervisor
    } do
      %{id: sap_system1_id} = insert(:sap_system, health_details: nil)
      %{id: sap_system2_id} = insert(:sap_system, health_details: nil)

      instance1 = build(:sap_system_instance, status: Status.green())
      instance2 = build(:sap_system_instance, status: Status.red())

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn SapSystem, ^sap_system1_id, :infinity ->
        %SapSystem{
          sap_system_id: sap_system1_id,
          instances: [instance1],
          database_health: Health.passing()
        }
      end)
      |> expect(:aggregate_state, fn SapSystem, ^sap_system2_id, :infinity ->
        %SapSystem{
          sap_system_id: sap_system2_id,
          instances: [instance2],
          database_health: Health.warning()
        }
      end)

      log =
        capture_log(fn ->
          assert {:ok, 2} = SapSystemsBackfill.backfill(task_supervisor)
        end)

      assert log =~ "Backfilled the health details of 2 SAP systems"

      assert [
               %SapSystemReadModel{
                 id: ^sap_system1_id,
                 health_details: %SapSystemHealthDetails{
                   instances_health: %HealthValueDetails{value: Health.passing()},
                   database_health: %HealthValueDetails{value: Health.passing()}
                 }
               },
               %SapSystemReadModel{
                 id: ^sap_system2_id,
                 health_details: %SapSystemHealthDetails{
                   instances_health: %HealthValueDetails{value: Health.critical()},
                   database_health: %HealthValueDetails{value: Health.warning()}
                 }
               }
             ] =
               Repo.all(
                 from s in SapSystemReadModel,
                   where: s.id in ^[sap_system1_id, sap_system2_id],
                   order_by: [asc: s.inserted_at, asc: s.id]
               )
    end

    test "skips SAP systems that fail to load aggregate", %{task_supervisor: task_supervisor} do
      %{id: failing_sap_system_id} = insert(:sap_system, health_details: nil)
      %{id: successful_sap_system_id} = insert(:sap_system, health_details: nil)

      instance = build(:sap_system_instance, status: Status.green())

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn SapSystem, ^failing_sap_system_id, :infinity ->
        exit(:unexpected_failure)
      end)
      |> expect(:aggregate_state, fn SapSystem, ^successful_sap_system_id, :infinity ->
        %SapSystem{
          sap_system_id: successful_sap_system_id,
          instances: [instance],
          database_health: Health.passing()
        }
      end)

      capture_log(fn ->
        assert {:ok, 1} = SapSystemsBackfill.backfill(task_supervisor)
      end)

      assert is_nil(Repo.get!(SapSystemReadModel, failing_sap_system_id).health_details)
      refute is_nil(Repo.get!(SapSystemReadModel, successful_sap_system_id).health_details)
    end
  end
end
