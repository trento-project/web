# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.HostsTest do
  use ExUnit.Case, async: false
  use Trento.DataCase

  import ExUnit.CaptureLog
  import Mox
  import Trento.Factory

  require Trento.Enums.Health, as: Health
  require Trento.SoftwareUpdates.Enums.SoftwareUpdatesHealth, as: SoftwareUpdatesHealth

  alias Trento.Hosts.Host
  alias Trento.Hosts.Projections.{HostHealthDetails, HostReadModel}
  alias Trento.Hosts.ValueObjects.HealthDetails
  alias Trento.Release.Backfill.Hosts, as: HostsBackfill
  alias Trento.Repo
  alias Trento.Support.HealthValueDetails

  setup :set_mox_from_context
  setup :verify_on_exit!

  setup do
    Logger.put_module_level(HostsBackfill, :info)
    task_supervisor = start_supervised!(Task.Supervisor)
    {:ok, task_supervisor: task_supervisor}
  end

  describe "backfill/2" do
    test "returns {:ok, 0} and does not log when no hosts require backfill", %{
      task_supervisor: task_supervisor
    } do
      insert(:host, health_details: build(:host_health_details_projection))

      log =
        capture_log(fn ->
          assert {:ok, 0} = HostsBackfill.backfill(task_supervisor)
        end)

      refute log =~ "Backfilled the health details"
    end

    test "backfills health details for hosts with nil health_details", %{
      task_supervisor: task_supervisor
    } do
      %{id: host1_id} = insert(:host, health_details: nil)
      %{id: host2_id} = insert(:host, health_details: nil)

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn Host, ^host1_id, :infinity ->
        %Host{
          host_id: host1_id,
          health_details: %HealthDetails{
            checks_health: Health.passing(),
            saptune_health: Health.warning(),
            software_updates_discovery_health: SoftwareUpdatesHealth.not_set()
          }
        }
      end)
      |> expect(:aggregate_state, fn Host, ^host2_id, :infinity ->
        %Host{
          host_id: host2_id,
          health_details: %HealthDetails{
            checks_health: Health.critical(),
            saptune_health: Health.passing(),
            software_updates_discovery_health: SoftwareUpdatesHealth.critical()
          }
        }
      end)

      log =
        capture_log(fn ->
          assert {:ok, 2} = HostsBackfill.backfill(task_supervisor)
        end)

      assert log =~ "Backfilled the health details of 2 hosts"

      assert [
               %HostReadModel{
                 id: ^host1_id,
                 health_details: %HostHealthDetails{
                   checks_health: %HealthValueDetails{value: Health.passing()},
                   saptune_health: %HealthValueDetails{value: Health.warning()},
                   software_updates_discovery_health: %HealthValueDetails{
                     value: Health.unknown(),
                     reason: "not_set"
                   }
                 }
               },
               %HostReadModel{
                 id: ^host2_id,
                 health_details: %HostHealthDetails{
                   checks_health: %HealthValueDetails{value: Health.critical()},
                   saptune_health: %HealthValueDetails{value: Health.passing()},
                   software_updates_discovery_health: %HealthValueDetails{
                     value: SoftwareUpdatesHealth.critical(),
                     reason: ""
                   }
                 }
               }
             ] =
               Repo.all(
                 from h in HostReadModel,
                   where: h.id in ^[host1_id, host2_id],
                   order_by: [asc: h.inserted_at, asc: h.id]
               )
    end

    test "skips hosts that fail to load aggregate", %{task_supervisor: task_supervisor} do
      %{id: failing_host_id} = insert(:host, health_details: nil)
      %{id: successful_host_id} = insert(:host, health_details: nil)

      Trento.Commanded.Mock
      |> expect(:aggregate_state, fn Host, ^failing_host_id, :infinity ->
        exit(:unexpected_failure)
      end)
      |> expect(:aggregate_state, fn Host, ^successful_host_id, :infinity ->
        %Host{
          host_id: successful_host_id,
          health_details: %HealthDetails{
            checks_health: Health.passing(),
            saptune_health: Health.passing(),
            software_updates_discovery_health: SoftwareUpdatesHealth.not_set()
          }
        }
      end)

      capture_log(fn ->
        assert {:ok, 1} = HostsBackfill.backfill(task_supervisor)
      end)

      assert is_nil(Repo.get!(HostReadModel, failing_host_id).health_details)
      refute is_nil(Repo.get!(HostReadModel, successful_host_id).health_details)
    end
  end
end
