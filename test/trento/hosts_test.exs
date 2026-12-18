# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.HostsTest do
  use ExUnit.Case
  use Trento.DataCase

  import Trento.Factory
  import Mox

  alias Trento.Hosts.Commands.SelectHostChecks

  alias Trento.Heartbeats.Heartbeat
  alias Trento.{Hosts, Repo}

  alias Trento.Hosts.Projections.{
    HostReadModel,
    SlesSubscriptionReadModel
  }

  alias Trento.Operations.V1.{
    OperationRequested,
    OperationTarget
  }

  alias Trento.Infrastructure.Checks.AMQP.Publisher
  alias Trento.Infrastructure.Operations.AMQP.Publisher, as: OperationsPublisher

  alias Google.Protobuf.Value, as: ProtobufValue

  require Logger

  @moduletag :integration

  setup :verify_on_exit!

  describe "SLES Subscriptions" do
    test "No SLES4SAP Subscriptions detected" do
      assert 0 = SlesSubscriptionReadModel |> Repo.all() |> length()
      assert 0 = Hosts.get_all_sles_subscriptions()
    end

    test "Detects the correct number of SLES4SAP Subscriptions" do
      [%{id: host_id_1}, %{id: host_id_2}] = insert_list(2, :host)
      %{id: deregistered_host_id} = insert(:host, deregistered_at: DateTime.utc_now())
      insert(:sles_subscription, host_id: host_id_1, identifier: "SLES_SAP")
      insert(:sles_subscription, host_id: host_id_2, identifier: "SLES_SAP")
      insert(:sles_subscription, host_id: deregistered_host_id, identifier: "SLES_SAP")
      insert(:sles_subscription, identifier: "sle-module-server-applications")

      assert 4 = SlesSubscriptionReadModel |> Repo.all() |> length()
      assert 2 = Hosts.get_all_sles_subscriptions()
    end
  end

  describe "get_all_hosts/0" do
    test "should list all hosts except the deregistered ones" do
      registered_hosts = Enum.map(0..9, fn i -> insert(:host, hostname: "hostname_#{i}") end)

      last_heartbeats =
        Enum.map(registered_hosts, fn %HostReadModel{id: id} ->
          insert(:heartbeat, agent_id: id)
        end)

      deregistered_host = insert(:host, deregistered_at: DateTime.utc_now())

      hosts = Hosts.get_all_hosts()
      hosts_ids = Enum.map(hosts, & &1.id)

      assert Enum.map(registered_hosts, & &1.id) == hosts_ids

      assert Enum.map(hosts, & &1.last_heartbeat_timestamp) ==
               Enum.map(last_heartbeats, & &1.timestamp)

      refute deregistered_host.id in hosts_ids
    end

    test "should support filtering hosts with extra clauses" do
      %{id: pull_host_id} = insert(:host, prometheus_mode: :pull)
      %{id: push_host_id} = insert(:host, prometheus_mode: :push)

      pull_hosts = Hosts.get_all_hosts(where: [prometheus_mode: :pull])
      pull_hosts_ids = Enum.map(pull_hosts, & &1.id)

      push_hosts = Hosts.get_all_hosts(where: [prometheus_mode: :push])
      push_hosts_ids = Enum.map(push_hosts, & &1.id)

      assert pull_host_id in pull_hosts_ids
      refute push_host_id in pull_hosts_ids

      assert push_host_id in push_hosts_ids
      refute pull_host_id in push_hosts_ids
    end
  end

  describe "get_hosts_for_prometheus_targets/0" do
    test "should only return hosts with prometheus_mode pull" do
      %{id: pull_host_id_1} = insert(:host, prometheus_mode: :pull)
      %{id: pull_host_id_2} = insert(:host, prometheus_mode: :pull)
      %{id: push_host_id} = insert(:host, prometheus_mode: :push)

      hosts = Hosts.get_hosts_for_prometheus_targets()
      hosts_ids = Enum.map(hosts, & &1.id)

      assert length(hosts_ids) == 2
      assert pull_host_id_1 in hosts_ids
      assert pull_host_id_2 in hosts_ids
      refute push_host_id in hosts_ids
    end

    test "should exclude both deregistered and push mode hosts" do
      %{id: active_pull_host_id} = insert(:host, prometheus_mode: :pull)
      insert(:host, prometheus_mode: :pull, deregistered_at: DateTime.utc_now())
      insert(:host, prometheus_mode: :push)
      insert(:host, prometheus_mode: :push, deregistered_at: DateTime.utc_now())

      hosts = Hosts.get_hosts_for_prometheus_targets()
      hosts_ids = Enum.map(hosts, & &1.id)

      assert length(hosts_ids) == 1
      assert active_pull_host_id in hosts_ids
    end

    test "should return empty list when all hosts are push mode" do
      insert_list(3, :host, prometheus_mode: :push)

      hosts = Hosts.get_hosts_for_prometheus_targets()

      assert hosts == []
    end
  end

  describe "get_host_by_id/1" do
    test "should return host" do
      %HostReadModel{id: id} = insert(:host)
      %Heartbeat{timestamp: timestamp} = insert(:heartbeat, agent_id: id)

      host = Hosts.get_host_by_id(id)

      assert host.id == id
      assert host.last_heartbeat_timestamp == timestamp
    end

    test "should return nil if host is deregistered" do
      %HostReadModel{id: id} = insert(:host, deregistered_at: DateTime.utc_now())

      host = Hosts.get_host_by_id(id)

      assert host == nil
    end

    test "should return nil if host does not exist" do
      host = Hosts.get_host_by_id(UUID.uuid4())

      assert host == nil
    end
  end

  describe "get_hosts_by_ids/1" do
    test "should return an empty list when no ids match" do
      insert(:host)

      assert [] == Hosts.get_hosts_by_ids([UUID.uuid4()])
      assert [] == Hosts.get_hosts_by_ids([])
    end

    test "should return only the requested registered hosts" do
      [%{id: host_id_1}, %{id: host_id_2}] = expected_hosts = insert_list(2, :host)
      %{id: deregistered_host_id} = insert(:host, deregistered_at: DateTime.utc_now())
      insert(:host)

      hosts =
        Hosts.get_hosts_by_ids([
          host_id_1,
          host_id_2,
          deregistered_host_id,
          UUID.uuid4()
        ])

      assert Enum.sort_by(expected_hosts, & &1.id) == Enum.sort_by(hosts, & &1.id)
    end
  end

  describe "registered?/1" do
    test "should tell whether a host is registered" do
      %{id: registered_host_id} = insert(:host)
      %{id: deregistered_host_id} = insert(:host, deregistered_at: DateTime.utc_now())
      # Added to a cluster before its own registration was projected
      %{id: not_registered_host_id} = insert(:host, hostname: nil)

      assert Hosts.registered?(registered_host_id)
      refute Hosts.registered?(deregistered_host_id)
      refute Hosts.registered?(not_registered_host_id)
      refute Hosts.registered?(UUID.uuid4())
    end
  end

  describe "retrieving a host by identifier" do
    test "should not return a non existent host" do
      assert {:error, :not_found} == Hosts.by_id(Faker.UUID.v4())
    end

    test "should return an existent host, whether it is registered or not" do
      %{id: registered_host_id} = insert(:host)

      %{id: deregistered_host_id} =
        insert(:host, deregistered_at: Faker.DateTime.backward(1))

      for host_id <- [registered_host_id, deregistered_host_id] do
        assert {:ok, %HostReadModel{id: ^host_id}} = Hosts.by_id(host_id)
      end
    end
  end

  describe "Check Selection" do
    test "should dispatch command on Check Selection" do
      host_id = Faker.UUID.v4()
      selected_checks = Enum.map(0..4, fn _ -> Faker.UUID.v4() end)

      expect(
        Trento.Commanded.Mock,
        :dispatch,
        fn %SelectHostChecks{
             host_id: ^host_id,
             checks: ^selected_checks
           } ->
          :ok
        end
      )

      assert :ok = Hosts.select_checks(host_id, selected_checks)
    end

    test "should return command dispatching error" do
      host_id = Faker.UUID.v4()
      selected_checks = Enum.map(0..4, fn _ -> Faker.UUID.v4() end)

      expect(
        Trento.Commanded.Mock,
        :dispatch,
        fn %SelectHostChecks{
             host_id: ^host_id,
             checks: ^selected_checks
           } ->
          {:error, :some_error}
        end
      )

      assert {:error, :some_error} = Hosts.select_checks(host_id, selected_checks)
    end
  end

  describe "Checks Execution" do
    test "should start an execution" do
      %{id: host_id, provider: provider, arch: arch} = insert(:host)

      expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, fn Publisher,
                                                                        "executions",
                                                                        message ->
        assert message.group_id == host_id
        assert length(message.targets) == 1

        assert message.env == %{
                 "provider" => %ProtobufValue{kind: {:string_value, Atom.to_string(provider)}},
                 "arch" => %ProtobufValue{kind: {:string_value, Atom.to_string(arch)}}
               }

        assert message.target_type == "host"

        :ok
      end)

      assert :ok = Hosts.request_checks_execution(host_id)
    end

    test "should not start an execution for an unregistered host" do
      %{id: deregistered_host} = insert(:host, deregistered_at: DateTime.utc_now())

      for deregistered_host_id <- [deregistered_host, Faker.UUID.v4()] do
        expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, 0, fn Publisher, _, _ ->
          :ok
        end)

        assert {:error, :not_found} = Hosts.request_checks_execution(deregistered_host_id)
      end
    end

    test "should not start an execution with an empty selection" do
      %{id: host_id} = insert(:host, selected_checks: [])

      expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, 0, fn Publisher, _, _ ->
        :ok
      end)

      assert {:error, :no_checks_selected} = Hosts.request_checks_execution(host_id)
    end

    test "should return an error on message publishing failure" do
      %{id: host_id} = insert(:host)

      expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, fn Publisher, _, _ ->
        {:error, :amqp_error}
      end)

      assert {:error, :amqp_error} = Hosts.request_checks_execution(host_id)
    end
  end

  describe "request operation" do
    saptune_operations_scenarios = [
      %{
        operation: :saptune_solution_apply,
        expected_operator: "saptuneapplysolution@v1"
      },
      %{
        operation: :saptune_solution_change,
        expected_operator: "saptunechangesolution@v1"
      }
    ]

    for %{operation: operation} = scenario <- saptune_operations_scenarios do
      @saptune_operation scenario

      test "should request #{Atom.to_string(operation)} operation" do
        host_id = UUID.uuid4()

        %{operation: saptune_operation, expected_operator: expected_operator} = @saptune_operation

        expect(
          Trento.Infrastructure.Messaging.Adapter.Mock,
          :publish,
          1,
          fn OperationsPublisher,
             "requests",
             %OperationRequested{
               group_id: ^host_id,
               operation_type: ^expected_operator,
               targets: [
                 %OperationTarget{
                   agent_id: ^host_id,
                   arguments: %{"solution" => %ProtobufValue{kind: {:string_value, "HANA"}}}
                 }
               ]
             } ->
            :ok
          end
        )

        assert {:ok, _} =
                 Hosts.request_operation(saptune_operation, host_id, %{solution: "HANA"})
      end
    end

    test "should return operation_not_found if the given operation does not exist" do
      assert {:error, :operation_not_found} = Hosts.request_operation(:unknown, UUID.uuid4(), %{})
    end
  end

  describe "request_bulk_operation/3" do
    for operation <- [:reboot] do
      @operation operation

      test "should request #{@operation} operation on every host" do
        host_id_1 = UUID.uuid4()
        host_id_2 = UUID.uuid4()

        expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, 2, fn
          OperationsPublisher, "requests", %OperationRequested{} -> :ok
        end)

        assert {:ok, _bulk_operation_id,
                [
                  %{resource_id: ^host_id_1, operation_id: operation_id_1},
                  %{resource_id: ^host_id_2, operation_id: operation_id_2}
                ], []} = Hosts.request_bulk_operation(@operation, [host_id_1, host_id_2], %{})

        refute operation_id_1 == operation_id_2
      end
    end

    test "should return an error when all the messaging requests fail" do
      host_ids = [UUID.uuid4(), UUID.uuid4()]

      expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, 2, fn
        OperationsPublisher, "requests", %OperationRequested{} -> {:error, :amqp_error}
      end)

      assert {:error, :bulk_operation_request_failed} =
               Hosts.request_bulk_operation(:reboot, host_ids, %{})
    end

    test "should return operation_not_found for unsupported operations" do
      for operation <- [:unknown, :saptune_solution_apply] do
        assert {:error, :operation_not_found} =
                 Hosts.request_bulk_operation(operation, [UUID.uuid4()], %{})
      end
    end

    solution_scenarios = [
      %{
        family: :netweaver,
        db_instances: build_list(2, :database_instance),
        app_instances: [],
        solution: "HANA",
        saptune_status: nil,
        operation: "saptuneapplysolution@v1"
      },
      %{
        family: :netweaver,
        db_instances: [],
        app_instances: build_list(2, :application_instance),
        solution: "NETWEAVER",
        saptune_status: nil,
        operation: "saptuneapplysolution@v1"
      },
      %{
        family: :netweaver,
        db_instances: build_list(2, :database_instance),
        app_instances: build_list(2, :application_instance),
        solution: "NETWEAVER+HANA",
        saptune_status: nil,
        operation: "saptuneapplysolution@v1"
      },
      %{
        family: :s4hana,
        db_instances: build_list(2, :database_instance),
        app_instances: [],
        solution: "S4HANA-DBSERVER",
        saptune_status: nil,
        operation: "saptuneapplysolution@v1"
      },
      %{
        family: :s4hana,
        db_instances: [],
        app_instances: build_list(2, :application_instance),
        solution: "S4HANA-APPSERVER",
        saptune_status: nil,
        operation: "saptuneapplysolution@v1"
      },
      %{
        family: :s4hana,
        db_instances: build_list(2, :database_instance),
        app_instances: build_list(2, :application_instance),
        solution: "S4HANA-APP+DB",
        saptune_status: nil,
        operation: "saptuneapplysolution@v1"
      },
      %{
        family: :netweaver,
        db_instances: build_list(2, :database_instance),
        app_instances: [],
        solution: "HANA",
        saptune_status: build(:saptune_status),
        operation: "saptunechangesolution@v1"
      },
      %{
        family: :netweaver,
        db_instances: [],
        app_instances: build_list(2, :application_instance),
        solution: "NETWEAVER",
        saptune_status: build(:saptune_status),
        operation: "saptunechangesolution@v1"
      },
      %{
        family: :netweaver,
        db_instances: build_list(2, :database_instance),
        app_instances: build_list(2, :application_instance),
        solution: "NETWEAVER+HANA",
        saptune_status: build(:saptune_status),
        operation: "saptunechangesolution@v1"
      },
      %{
        family: :s4hana,
        db_instances: build_list(2, :database_instance),
        app_instances: [],
        solution: "S4HANA-DBSERVER",
        saptune_status: build(:saptune_status),
        operation: "saptunechangesolution@v1"
      },
      %{
        family: :s4hana,
        db_instances: [],
        app_instances: build_list(2, :application_instance),
        solution: "S4HANA-APPSERVER",
        saptune_status: build(:saptune_status),
        operation: "saptunechangesolution@v1"
      },
      %{
        family: :s4hana,
        db_instances: build_list(2, :database_instance),
        app_instances: build_list(2, :application_instance),
        solution: "S4HANA-APP+DB",
        saptune_status: build(:saptune_status),
        operation: "saptunechangesolution@v1"
      }
    ]

    for %{
          family: family,
          db_instances: db_instances,
          app_instances: app_instances,
          solution: solution,
          saptune_status: saptune_status,
          operation: operation
        } <- solution_scenarios do
      @family family
      @db_instances db_instances
      @app_instances app_instances
      @solution solution
      @saptune_status saptune_status
      @operation operation

      test "should request the #{solution} solution and #{operation} operation for host with the #{family} family for saptune_solution" do
        %{id: host_id} =
          insert(:host,
            saptune_status: @saptune_status,
            database_instances: @db_instances,
            application_instances: @app_instances
          )

        expected_solution = @solution
        expected_operation = @operation

        expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, 1, fn
          OperationsPublisher,
          "requests",
          %OperationRequested{
            group_id: ^host_id,
            operation_type: ^expected_operation,
            targets: [
              %OperationTarget{
                agent_id: ^host_id,
                arguments: %{
                  "solution" => %ProtobufValue{kind: {:string_value, ^expected_solution}}
                }
              }
            ]
          } ->
            :ok
        end)

        assert {:ok, _, [%{resource_id: ^host_id}], []} =
                 Hosts.request_bulk_operation(:saptune_solution, [host_id], %{
                   solution_family: @family
                 })
      end
    end

    test "should report request error as failed requests for saptune_solution if the host is not found or SAP workload is not present" do
      %{id: host_id} =
        insert(:host,
          saptune_status: nil,
          database_instances: build_list(2, :database_instance),
          application_instances: []
        )

      %{id: sap_not_present_host_id} =
        insert(:host,
          saptune_status: nil,
          database_instances: [],
          application_instances: []
        )

      missing_host_id = UUID.uuid4()

      expect(Trento.Infrastructure.Messaging.Adapter.Mock, :publish, 1, fn
        OperationsPublisher, "requests", %OperationRequested{} -> :ok
      end)

      assert {:ok, _, [%{resource_id: ^host_id}],
              [
                %{resource_id: ^sap_not_present_host_id, reason: :sap_workload_not_present},
                %{resource_id: ^missing_host_id, reason: :not_found}
              ]} =
               Hosts.request_bulk_operation(
                 :saptune_solution,
                 [host_id, sap_not_present_host_id, missing_host_id],
                 %{
                   solution_family: :s4hana
                 }
               )
    end

    test "should fail with invalid_params when saptune_solution is requested without proper solution_family" do
      assert {:error, :invalid_params} = Hosts.request_bulk_operation(:saptune_solution, [], %{})

      assert {:error, :invalid_params} =
               Hosts.request_bulk_operation(
                 :saptune_solution,
                 [],
                 %{
                   solution_family: "foo"
                 }
               )
    end
  end

  describe "saptune_solution_applied?/1" do
    test "should return true when the host has an applied solution" do
      host = build(:host, saptune_status: build(:saptune_status))

      assert Hosts.saptune_solution_applied?(host)
    end

    test "should return false when the host has no applied solution" do
      host = build(:host, saptune_status: build(:saptune_status, applied_solution: nil))

      refute Hosts.saptune_solution_applied?(host)
    end

    test "should return false when the host has no saptune status" do
      host = build(:host, saptune_status: nil)

      refute Hosts.saptune_solution_applied?(host)
    end
  end
end
