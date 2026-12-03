# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release.Backfill.HelperTest do
  use ExUnit.Case, async: false

  import ExUnit.CaptureLog
  import Mox

  alias Trento.Hosts.Host
  alias Trento.Release.Backfill.Helper

  setup :set_mox_from_context
  setup :verify_on_exit!

  setup do
    task_supervisor = start_supervised!(Task.Supervisor)
    {:ok, task_supervisor: task_supervisor}
  end

  describe "load_aggregate_isolated/4" do
    test "loads aggregate state successfully", %{task_supervisor: task_supervisor} do
      aggregate_id = Faker.UUID.v4()
      expected_aggregate = %Host{host_id: aggregate_id, hostname: "test-host"}

      expect(Trento.Commanded.Mock, :aggregate_state, fn Host, ^aggregate_id, :infinity ->
        expected_aggregate
      end)

      assert {:ok, ^expected_aggregate} =
               Helper.load_aggregate_isolated(task_supervisor, Host, aggregate_id, 1000)
    end

    test "handles timeout and brutally kills task", %{task_supervisor: task_supervisor} do
      aggregate_id = Faker.UUID.v4()

      expect(Trento.Commanded.Mock, :aggregate_state, fn Host, ^aggregate_id, :infinity ->
        Process.sleep(20)
      end)

      log =
        capture_log(fn ->
          assert :error =
                   Helper.load_aggregate_isolated(task_supervisor, Host, aggregate_id, 5)
        end)

      assert log =~ "Timed out loading the aggregate of Host #{aggregate_id}"
    end

    test "handles task exit and logs error", %{task_supervisor: task_supervisor} do
      aggregate_id = Faker.UUID.v4()

      expect(Trento.Commanded.Mock, :aggregate_state, fn Host, ^aggregate_id, :infinity ->
        exit(:crashed)
      end)

      log =
        capture_log(fn ->
          assert :error =
                   Helper.load_aggregate_isolated(task_supervisor, Host, aggregate_id, 1000)
        end)

      assert log =~
               "Could not load the aggregate of Host #{aggregate_id} to backfill its health details: :crashed"
    end
  end
end
