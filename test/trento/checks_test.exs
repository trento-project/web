# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.ChecksTest do
  use ExUnit.Case, async: false
  use Trento.DataCase

  import ExUnit.CaptureLog
  import Mox
  import Trento.Factory

  require Trento.Clusters.Enums.ClusterType, as: ClusterType

  alias Trento.Checks
  alias Trento.Checks.ChecksExecutionRequest
  alias Trento.Checks.Frequency
  alias Trento.Checks.TargetSettings
  alias Trento.Checks.V1.ExecutionRequested
  alias Trento.Infrastructure.Checks.AMQP.Publisher
  alias Trento.Infrastructure.Messaging.Adapter.Mock, as: Messaging
  alias Trento.Settings.ChecksFrequencySettings
  alias Trento.Support.DateService

  @now ~U[2026-03-02 10:00:00.000000Z]

  setup :verify_on_exit!

  setup do
    stub(DateService.Mock, :utc_now, fn -> @now end)

    :ok
  end

  describe "requesting the due checks executions" do
    for target_type <- [:host, :cluster] do
      @target_type target_type

      test "should request the #{target_type}s never requested, and store the request time" do
        %{id: target_id} = insert_target(@target_type)

        assert_requested(@target_type, [target_id])

        assert %ChecksExecutionRequest{target_type: @target_type, last_requested_at: @now} =
                 Repo.get!(ChecksExecutionRequest, target_id)
      end

      test "should request again the #{target_type}s last requested 5 minutes ago, by default" do
        %{id: due_id} = insert_target(@target_type)

        insert(:checks_execution_request,
          target_type: @target_type,
          target_id: due_id,
          last_requested_at: ~U[2026-03-02 09:55:00.000000Z]
        )

        %{id: recent_id} = insert_target(@target_type)

        insert(:checks_execution_request,
          target_type: @target_type,
          target_id: recent_id,
          last_requested_at: ~U[2026-03-02 09:58:00.000000Z]
        )

        assert_requested(@target_type, [due_id])

        assert %ChecksExecutionRequest{last_requested_at: @now} =
                 Repo.get!(ChecksExecutionRequest, due_id)

        assert %ChecksExecutionRequest{last_requested_at: ~U[2026-03-02 09:58:00.000000Z]} =
                 Repo.get!(ChecksExecutionRequest, recent_id)
      end

      test "should publish the periodic request of a #{target_type}" do
        :ok = Checks.subscribe_to_events()
        %{id: target_id} = insert_target(@target_type)

        assert_requested(@target_type, [target_id])

        assert_receive {:checks_execution_requested, @target_type, ^target_id,
                        ~U[2026-03-02 10:00:00.000000Z]}
      end

      test "should not publish a failed request of a #{target_type}" do
        :ok = Checks.subscribe_to_events()
        %{id: target_id} = insert_target(@target_type)

        expect(Messaging, :publish, fn _, _, _ -> {:error, :boom} end)

        capture_log(fn ->
          assert :ok = Checks.request_due_executions(@target_type, @now, DateService.Mock)
        end)

        refute_receive {:checks_execution_requested, _, ^target_id, _}
      end

      test "should request the #{target_type}s with an own frequency at that frequency" do
        insert(:checks_frequency_settings,
          enabled: true,
          frequency: %Frequency{value: 5, unit: :minute}
        )

        %{id: hourly_id} = insert_target(@target_type)

        insert(:checks_target_settings,
          target_type: @target_type,
          target_id: hourly_id,
          frequency: %Frequency{value: 1, unit: :hour}
        )

        insert(:checks_execution_request,
          target_type: @target_type,
          target_id: hourly_id,
          last_requested_at: ~U[2026-03-02 09:30:00.000000Z]
        )

        %{id: due_id} = insert_target(@target_type)

        insert(:checks_execution_request,
          target_type: @target_type,
          target_id: due_id,
          last_requested_at: ~U[2026-03-02 09:30:00.000000Z]
        )

        assert_requested(@target_type, [due_id])
      end

      test "should request the enabled #{target_type}s while the global settings are disabled" do
        insert(:checks_frequency_settings,
          enabled: false,
          frequency: %Frequency{value: 5, unit: :minute}
        )

        %{id: own_id} = insert_target(@target_type)

        insert(:checks_target_settings,
          target_type: @target_type,
          target_id: own_id,
          enabled: true
        )

        insert_target(@target_type)

        assert_requested(@target_type, [own_id])
      end

      test "should request the enabled #{target_type}s while the global settings are disabled from the environment" do
        previous = Application.get_env(:trento, :checks_frequency)
        Application.put_env(:trento, :checks_frequency, :disabled)
        on_exit(fn -> Application.put_env(:trento, :checks_frequency, previous) end)

        %{id: own_id} = insert_target(@target_type)

        insert(:checks_target_settings,
          target_type: @target_type,
          target_id: own_id,
          enabled: true
        )

        insert_target(@target_type)

        assert_requested(@target_type, [own_id])
      end

      test "should request the #{target_type}s with an own frequency more frequent than the global one" do
        insert(:checks_frequency_settings,
          enabled: true,
          frequency: %Frequency{value: 1, unit: :hour}
        )

        %{id: frequent_id} = insert_target(@target_type)

        insert(:checks_target_settings,
          target_type: @target_type,
          target_id: frequent_id,
          frequency: %Frequency{value: 5, unit: :minute}
        )

        insert(:checks_execution_request,
          target_type: @target_type,
          target_id: frequent_id,
          last_requested_at: ~U[2026-03-02 09:50:00.000000Z]
        )

        %{id: global_id} = insert_target(@target_type)

        insert(:checks_execution_request,
          target_type: @target_type,
          target_id: global_id,
          last_requested_at: ~U[2026-03-02 09:50:00.000000Z]
        )

        assert_requested(@target_type, [frequent_id])
      end

      test "should skip the #{target_type}s with disabled settings while the global ones are enabled" do
        %{id: off_id} = insert_target(@target_type)

        insert(:checks_target_settings,
          target_type: @target_type,
          target_id: off_id,
          enabled: false
        )

        %{id: on_id} = insert_target(@target_type)

        assert_requested(@target_type, [on_id])
      end

      test "should not use the settings of another target type with the same id as a #{target_type}" do
        [other_target_type] = [:host, :cluster] -- [@target_type]
        %{id: target_id} = insert_target(@target_type)

        insert(:checks_target_settings,
          target_type: other_target_type,
          target_id: target_id,
          enabled: false
        )

        assert_requested(@target_type, [target_id])
      end
    end

    test "should store the time of each request, not the time of its job" do
      %{id: host_id} = insert(:host)

      stub(DateService.Mock, :utc_now, fn -> ~U[2026-03-02 10:00:40.000000Z] end)

      assert_requested(:host, [host_id])

      assert %ChecksExecutionRequest{last_requested_at: ~U[2026-03-02 10:00:40.000000Z]} =
               Repo.get!(ChecksExecutionRequest, host_id)
    end

    test "should decide at the minute of its job, also when the job is stamped later in it" do
      %{id: host_id} = insert(:host)

      insert(:checks_execution_request,
        target_type: :host,
        target_id: host_id,
        last_requested_at: ~U[2026-03-02 10:00:40.000000Z]
      )

      assert ~U[2026-03-02 10:06:00.000000Z] ==
               %{enabled: true, frequency: %Frequency{value: 5, unit: :minute}}
               |> Checks.due_at(~U[2026-03-02 10:00:40.000000Z])
               |> Checks.next_execution_at(~U[2026-03-02 10:03:00.000000Z])

      # Due at 10:05:10: a job of 10:05 stamped 40 seconds after its minute, like one not
      # inserted by Oban cron
      assert_requested(:host, [], ~U[2026-03-02 10:05:40.000000Z])
      assert_requested(:host, [host_id], ~U[2026-03-02 10:06:00.000000Z])
    end

    test "should decide at the minute of its job, so that a late job does not run before the next execution" do
      %{id: host_id} = insert(:host)

      insert(:checks_execution_request,
        target_type: :host,
        target_id: host_id,
        last_requested_at: ~U[2026-03-02 10:00:30.005000Z]
      )

      assert ~U[2026-03-02 10:06:00.000000Z] ==
               %{enabled: true, frequency: %Frequency{value: 5, unit: :minute}}
               |> Checks.due_at(~U[2026-03-02 10:00:30.005000Z])
               |> Checks.next_execution_at(~U[2026-03-02 10:03:00.000000Z])

      # Due at 10:05:00.005: the job of 10:05 is scheduled a few milliseconds later, and starts late
      stub(DateService.Mock, :utc_now, fn -> ~U[2026-03-02 10:05:20.000000Z] end)
      assert_requested(:host, [], ~U[2026-03-02 10:05:00.012000Z])

      stub(DateService.Mock, :utc_now, fn -> ~U[2026-03-02 10:06:01.000000Z] end)
      assert_requested(:host, [host_id], ~U[2026-03-02 10:06:00.012000Z])
    end

    test "should decide at the minute it starts, when its job starts after its minute" do
      %{id: host_id} = insert(:host)

      insert(:checks_execution_request,
        target_type: :host,
        target_id: host_id,
        last_requested_at: ~U[2026-03-02 10:00:40.000000Z]
      )

      assert ~U[2026-03-02 10:06:00.000000Z] ==
               %{enabled: true, frequency: %Frequency{value: 5, unit: :minute}}
               |> Checks.due_at(~U[2026-03-02 10:00:40.000000Z])
               |> Checks.next_execution_at(~U[2026-03-02 10:03:00.000000Z])

      # Due at 10:05:10: the job of 10:05 starts at 10:06:20, after the job of 10:06 was skipped
      # as a duplicate of it
      stub(DateService.Mock, :utc_now, fn -> ~U[2026-03-02 10:06:20.000000Z] end)
      assert_requested(:host, [host_id], ~U[2026-03-02 10:05:00.000000Z])
    end

    test "should request only the targets of the given type" do
      %{id: host_id} = insert(:host)
      %{id: cluster_id} = insert_target(:cluster)

      assert_requested(:host, [host_id])
      assert_requested(:cluster, [cluster_id])
    end

    test "should request an execution for a cluster only once one of its hosts is registered" do
      %{id: cluster_id} = insert(:cluster)
      insert(:host, cluster_id: cluster_id, selected_checks: [], deregistered_at: @now)

      assert_requested(:cluster, [])

      insert(:host, cluster_id: cluster_id, selected_checks: [])

      assert_requested(:cluster, [cluster_id])
    end

    test "should request the clusters of every checkable type" do
      cluster_ids =
        for type <- [
              ClusterType.hana_scale_up(),
              ClusterType.hana_scale_out(),
              ClusterType.ascs_ers()
            ] do
          insert_target(:cluster, type: type).id
        end

      assert_requested(:cluster, cluster_ids)
    end

    for {frequency, due_after_seconds} <- [
          # 5 minutes less 30 seconds
          {%Frequency{value: 5, unit: :minute}, 270},
          # 6 hours less 30 seconds
          {%Frequency{value: 6, unit: :hour}, 21_570}
        ] do
      @frequency frequency
      @due_after_seconds due_after_seconds

      test "should request the targets due at #{frequency.value} #{frequency.unit}s, up to 30 seconds early" do
        insert(:checks_frequency_settings, frequency: @frequency)

        %{id: due_id} = insert(:host)

        insert(:checks_execution_request,
          target_type: :host,
          target_id: due_id,
          last_requested_at: DateTime.add(@now, -@due_after_seconds)
        )

        %{id: early_id} = insert(:host)

        insert(:checks_execution_request,
          target_type: :host,
          target_id: early_id,
          last_requested_at: DateTime.add(@now, -@due_after_seconds + 1)
        )

        assert_requested(:host, [due_id])
      end
    end

    test "should request nothing when the periodic checks are disabled" do
      insert(:checks_frequency_settings,
        enabled: false,
        frequency: %Frequency{value: 5, unit: :minute}
      )

      insert(:host)
      insert_target(:cluster)

      assert_requested(:host, [])
      assert_requested(:cluster, [])
    end

    test "should skip deregistered targets, targets without selected checks and clusters that cannot be checked" do
      skipped_ids =
        Enum.map(
          [
            insert(:host, deregistered_at: @now),
            insert_target(:cluster, deregistered_at: @now),
            insert(:host, selected_checks: []),
            insert_target(:cluster, selected_checks: []),
            insert_target(:cluster, type: ClusterType.unknown())
          ],
          & &1.id
        )

      log =
        capture_log(fn ->
          assert_requested(:host, [])
          assert_requested(:cluster, [])
        end)

      for target_id <- skipped_ids, do: refute(log =~ target_id)
    end

    test "should log a failed request and retry it at the next run" do
      %{id: never_requested_id} = insert(:host)

      %{id: requested_id} = insert(:host)

      insert(:checks_execution_request,
        target_type: :host,
        target_id: requested_id,
        last_requested_at: ~U[2026-03-02 09:50:00.000000Z]
      )

      expect(Messaging, :publish, 2, fn Publisher, "executions", %ExecutionRequested{} ->
        {:error, :amqp_error}
      end)

      log =
        capture_log([level: :error], fn ->
          assert :ok = Checks.request_due_executions(:host, @now, DateService.Mock)
        end)

      for host_id <- [never_requested_id, requested_id] do
        assert log =~
                 "Failed to request checks execution, host: #{host_id}, reason: :amqp_error"
      end

      assert nil == Repo.get(ChecksExecutionRequest, never_requested_id)

      assert %ChecksExecutionRequest{last_requested_at: ~U[2026-03-02 09:50:00.000000Z]} =
               Repo.get!(ChecksExecutionRequest, requested_id)

      assert_requested(:host, [never_requested_id, requested_id])
    end
  end

  describe "deleting the stale execution requests" do
    test "should delete the requests of the deregistered and removed targets, keeping the others" do
      %{id: registered_host_id} = insert(:host)
      %{id: unchecked_host_id} = insert(:host, selected_checks: [])
      %{id: deregistered_host_id} = insert(:host, deregistered_at: @now)
      %{id: registered_cluster_id} = insert(:cluster)
      %{id: deregistered_cluster_id} = insert(:cluster, deregistered_at: @now)

      for {target_type, target_id} <- [
            host: registered_host_id,
            host: unchecked_host_id,
            host: deregistered_host_id,
            host: Faker.UUID.v4(),
            cluster: registered_cluster_id,
            cluster: deregistered_cluster_id,
            cluster: Faker.UUID.v4()
          ] do
        insert(:checks_execution_request,
          target_type: target_type,
          target_id: target_id,
          last_requested_at: @now
        )
      end

      assert 4 == Checks.delete_stale_execution_requests()

      assert Enum.sort([registered_host_id, unchecked_host_id, registered_cluster_id]) ==
               ChecksExecutionRequest |> Repo.all() |> Enum.map(& &1.target_id) |> Enum.sort()
    end

    test "should keep the requests made since the clean up started" do
      %{id: host_id} = insert(:host, deregistered_at: @now)
      insert(:checks_execution_request, target_id: host_id, last_requested_at: @now)

      assert 0 == Checks.delete_stale_execution_requests(DateService.Mock)
      assert [%ChecksExecutionRequest{target_id: ^host_id}] = Repo.all(ChecksExecutionRequest)
    end
  end

  describe "deleting the stale target settings" do
    test "should delete the settings of the deregistered and removed targets, keeping the others" do
      %{id: registered_host_id} = insert(:host)
      %{id: unchecked_host_id} = insert(:host, selected_checks: [])
      %{id: deregistered_host_id} = insert(:host, deregistered_at: @now)
      %{id: registered_cluster_id} = insert(:cluster)
      %{id: deregistered_cluster_id} = insert(:cluster, deregistered_at: @now)

      for {target_type, target_id} <- [
            host: registered_host_id,
            host: unchecked_host_id,
            host: deregistered_host_id,
            host: Faker.UUID.v4(),
            cluster: registered_cluster_id,
            cluster: deregistered_cluster_id,
            cluster: Faker.UUID.v4()
          ] do
        insert(:checks_target_settings, target_type: target_type, target_id: target_id)
      end

      assert 4 == Checks.delete_stale_target_settings()

      assert Enum.sort([registered_host_id, unchecked_host_id, registered_cluster_id]) ==
               TargetSettings |> Repo.all() |> Enum.map(& &1.target_id) |> Enum.sort()
    end

    test "should keep the settings stored since the clean up started" do
      %{id: host_id} = insert(:host, deregistered_at: @now)
      insert(:checks_target_settings, target_type: :host, target_id: host_id, updated_at: @now)

      assert 0 == Checks.delete_stale_target_settings(DateService.Mock)
      assert [%TargetSettings{target_id: ^host_id}] = Repo.all(TargetSettings)
    end
  end

  describe "the due rule" do
    @five_minutes %{enabled: true, frequency: %Frequency{value: 5, unit: :minute}}

    for {name, effective, last_requested_at, now, due, next} <- [
          {"disabled settings", %{enabled: false, frequency: %Frequency{value: 5, unit: :minute}},
           ~U[2026-03-02 09:00:00.000000Z], ~U[2026-03-02 10:00:00.000000Z], false, nil},
          {"global settings disabled from the environment", %{enabled: false, frequency: nil},
           nil, ~U[2026-03-02 10:00:00.000000Z], false, nil},
          {"never requested", @five_minutes, nil, ~U[2026-03-02 10:00:20.000000Z], true,
           ~U[2026-03-02 10:01:00.000000Z]},
          {"299.993 seconds elapsed, due thanks to the tolerance", @five_minutes,
           ~U[2026-03-02 10:00:00.312000Z], ~U[2026-03-02 10:05:00.305000Z], true,
           ~U[2026-03-02 10:06:00.000000Z]},
          {"not yet due", @five_minutes, ~U[2026-03-02 10:00:00.312000Z],
           ~U[2026-03-02 10:03:00.000000Z], false, ~U[2026-03-02 10:05:00.000000Z]},
          {"a run late in the minute, due earlier in that minute", @five_minutes,
           ~U[2026-03-02 10:00:40.000000Z], ~U[2026-03-02 10:05:40.000000Z], true,
           ~U[2026-03-02 10:06:00.000000Z]},
          {"never requested, now on a full minute", @five_minutes, nil,
           ~U[2026-03-02 10:00:00.000000Z], true, ~U[2026-03-02 10:00:00.000000Z]},
          {"hours", %{enabled: true, frequency: %Frequency{value: 6, unit: :hour}},
           ~U[2026-03-02 05:00:00.000000Z], ~U[2026-03-02 10:00:00.000000Z], false,
           ~U[2026-03-02 11:00:00.000000Z]},
          {"weeks", %{enabled: true, frequency: %Frequency{value: 1, unit: :week}},
           ~U[2026-03-02 10:00:00.000000Z], ~U[2026-03-05 10:00:00.000000Z], false,
           ~U[2026-03-09 10:00:00.000000Z]}
        ] do
      @effective effective
      @last_requested_at last_requested_at
      @now_of_row now
      @due due
      @next next

      test "should decide and plan the execution with #{name}" do
        due_at = Checks.due_at(@effective, @last_requested_at)

        assert @due == Checks.due?(due_at, @now_of_row)
        assert @next == Checks.next_execution_at(due_at, @now_of_row)
      end
    end
  end

  describe "target settings" do
    test "should store, replace and delete the settings of a target" do
      target_id = Faker.UUID.v4()

      assert {:ok, %TargetSettings{enabled: true, frequency: %Frequency{value: 1, unit: :hour}}} =
               Checks.put_target_settings(:host, target_id, %{
                 enabled: true,
                 frequency: %{value: 1, unit: :hour}
               })

      assert {:ok, %TargetSettings{enabled: false, frequency: %Frequency{value: 6, unit: :hour}}} =
               Checks.put_target_settings(:host, target_id, %{
                 enabled: false,
                 frequency: %{value: 6, unit: :hour}
               })

      assert %TargetSettings{
               target_type: :host,
               enabled: false,
               frequency: %Frequency{value: 6, unit: :hour}
             } = Checks.get_target_settings(:host, target_id)

      assert :ok = Checks.delete_target_settings(:host, target_id)
      assert nil == Checks.get_target_settings(:host, target_id)
    end

    test "should delete the settings of a target only when not changed since the given time" do
      target_id = Faker.UUID.v4()

      insert(:checks_target_settings,
        target_type: :host,
        target_id: target_id,
        updated_at: ~U[2026-03-02 09:00:00.000000Z]
      )

      assert :ok =
               Checks.delete_target_settings(:host, target_id,
                 changed_before: ~U[2026-03-02 08:00:00.000000Z]
               )

      refute nil == Checks.get_target_settings(:host, target_id)

      assert :ok =
               Checks.delete_target_settings(:host, target_id,
                 changed_before: ~U[2026-03-02 10:00:00.000000Z]
               )

      assert nil == Checks.get_target_settings(:host, target_id)
    end

    test "should keep the settings of a host and a cluster with the same id apart" do
      target_id = Faker.UUID.v4()

      {:ok, _} =
        Checks.put_target_settings(:host, target_id, %{
          enabled: true,
          frequency: %{value: 1, unit: :hour}
        })

      {:ok, _} =
        Checks.put_target_settings(:cluster, target_id, %{
          enabled: false,
          frequency: %{value: 6, unit: :hour}
        })

      assert %TargetSettings{target_type: :host, enabled: true} =
               Checks.get_target_settings(:host, target_id)

      assert %TargetSettings{target_type: :cluster, enabled: false} =
               Checks.get_target_settings(:cluster, target_id)

      assert :ok = Checks.delete_target_settings(:cluster, target_id)

      assert nil == Checks.get_target_settings(:cluster, target_id)
      assert %TargetSettings{target_type: :host} = Checks.get_target_settings(:host, target_id)
    end

    test "should refuse a frequency that is not allowed" do
      assert {:error, %Ecto.Changeset{}} =
               Checks.put_target_settings(:host, Faker.UUID.v4(), %{
                 enabled: true,
                 frequency: %{value: 2, unit: :hour}
               })
    end

    test "should use the settings of the target, or else the global ones" do
      global = %ChecksFrequencySettings{enabled: false, frequency: nil, enforced_from_env: true}

      own =
        build(:checks_target_settings,
          enabled: true,
          frequency: %Frequency{value: 6, unit: :hour}
        )

      assert %{enabled: true, frequency: %Frequency{value: 6, unit: :hour}} =
               Checks.effective_settings(own, global)

      assert %{enabled: false, frequency: nil} = Checks.effective_settings(nil, global)
    end
  end

  # A cluster gets a registered host, without selected checks so that it is not a due host
  defp insert_target(target_type, attrs \\ [])

  defp insert_target(:host, attrs), do: insert(:host, attrs)

  defp insert_target(:cluster, attrs) do
    cluster = insert(:cluster, attrs)
    insert(:host, cluster_id: cluster.id, selected_checks: [])

    cluster
  end

  # Requests the due executions of the given type, for a job scheduled at the given time,
  # expecting one request for each of the given targets only
  defp assert_requested(target_type, expected_target_ids, scheduled_at \\ @now) do
    test_pid = self()

    expect(Messaging, :publish, length(expected_target_ids), fn Publisher,
                                                                "executions",
                                                                %ExecutionRequested{
                                                                  group_id: group_id
                                                                } ->
      send(test_pid, {:execution_requested, group_id})

      :ok
    end)

    assert :ok = Checks.request_due_executions(target_type, scheduled_at, DateService.Mock)

    assert Enum.sort(expected_target_ids) == Enum.sort(requested_target_ids([]))
  end

  defp requested_target_ids(target_ids) do
    receive do
      {:execution_requested, target_id} -> requested_target_ids([target_id | target_ids])
    after
      0 -> target_ids
    end
  end
end
