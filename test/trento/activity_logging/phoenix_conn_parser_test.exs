# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.ActivityLog.PhoenixConnParserTest do
  @moduledoc false

  use TrentoWeb.ConnCase, async: false

  import Trento.Factory

  alias Trento.ActivityLog.Correlations
  alias Trento.ActivityLog.Logger.Parser.PhoenixConnParser

  require Trento.ActivityLog.ActivityCatalog, as: ActivityCatalog

  @bulk_operation_scenarios [
    %{
      activity: :cluster_bulk_operation_requested,
      operation: :cluster_maintenance_change,
      resource_field: :cluster_id
    },
    %{
      activity: :host_bulk_operation_requested,
      operation: :reboot,
      resource_field: :host_id
    },
    %{
      activity: :database_bulk_operation_requested,
      operation: :database_start,
      resource_field: :database_id
    },
    %{
      activity: :sap_system_bulk_operation_requested,
      operation: :sap_system_start,
      resource_field: :sap_system_id
    }
  ]

  describe "actor detection" do
    test "should get the actor from the request payload for login attempts", %{conn: conn} do
      scenarios = [
        %{
          body_params: %{"username" => "foo"},
          expected_username: "foo"
        },
        %{
          body_params: %{"not-username" => "bar"},
          expected_username: "no_username"
        },
        %{
          body_params: %{},
          expected_username: "no_username"
        }
      ]

      for %{body_params: body_params, expected_username: expected_username} <- scenarios do
        assert PhoenixConnParser.get_activity_actor(:login_attempt, %{
                 conn
                 | body_params: body_params
               }) == expected_username
      end
    end

    test "should get the actor from the current user", %{conn: conn} do
      %{username: expected_username} = user = build(:user)

      pow_config = [otp_app: :trento]

      conn =
        conn
        |> Pow.Plug.put_config(pow_config)
        |> Pow.Plug.assign_current_user(user, pow_config)

      assert_for_relevant_activity(fn activity ->
        assert PhoenixConnParser.get_activity_actor(activity, conn) == expected_username
      end)
    end

    test "should fallback to system actor", %{conn: conn} do
      pow_config = [otp_app: :trento]

      conn = Pow.Plug.put_config(conn, pow_config)

      assert_for_relevant_activity(fn activity ->
        assert PhoenixConnParser.get_activity_actor(activity, conn) == "system"
      end)
    end
  end

  describe "metadata detection" do
    @correlation_id Faker.UUID.v4()
    for scenario <- [
          %{
            action: :api_key_generation,
            expected_metadata: %{"foo" => "bar", correlation_id: @correlation_id}
          },
          %{
            action: :activity_log_settings_update,
            expected_metadata: %{"foo" => "bar"}
          },
          %{
            action: :saving_smlm_settings,
            expected_metadata: %{"foo" => "bar", correlation_id: @correlation_id}
          },
          %{
            action: :changing_smlm_settings,
            expected_metadata: %{"foo" => "bar", correlation_id: @correlation_id}
          }
        ] do
      @scenario scenario
      test "should extract the request body as metadata for activity #{@scenario.action}", %{
        conn: %Plug.Conn{} = conn
      } do
        request_body = %{"foo" => "bar"}

        scenario_setup(@scenario.action, @correlation_id)

        assert @scenario.expected_metadata ==
                 PhoenixConnParser.get_activity_metadata(@scenario.action, %Plug.Conn{
                   conn
                   | body_params: request_body,
                     assigns: %{correlation_id: @correlation_id}
                 })
      end
    end

    test "should extract the resulting settings as metadata when changing the checks frequency",
         %{conn: %Plug.Conn{} = conn} do
      assert %{"enabled" => true, "frequency" => %{"value" => 6, "unit" => "hour"}} ==
               PhoenixConnParser.get_activity_metadata(
                 :changing_checks_frequency_settings,
                 %Plug.Conn{
                   conn
                   | body_params: %{enabled: true},
                     resp_body:
                       Jason.encode!(%{
                         enabled: true,
                         frequency: %{value: 6, unit: "hour"},
                         enforced_from_env: false
                       })
                 }
               )
    end

    test "should extract component id when requesting checks execution", %{
      conn: %Plug.Conn{} = conn
    } do
      host_id = Faker.UUID.v4()
      cluster_id = Faker.UUID.v4()

      scenarios = [
        %{
          action: :cluster_checks_execution_request,
          params: %{:cluster_id => cluster_id},
          expected_metadata: %{:cluster_id => cluster_id}
        },
        %{
          action: :host_checks_execution_request,
          params: %{:id => host_id},
          expected_metadata: %{:host_id => host_id}
        },
        %{
          action: :host_checks_execution_request,
          params: %{:foo => "bar"},
          expected_metadata: %{:host_id => nil}
        },
        %{
          action: :cluster_checks_execution_request,
          params: %{:foo => "bar"},
          expected_metadata: %{:cluster_id => nil}
        }
      ]

      for %{
            action: action,
            params: params,
            expected_metadata: expected_metadata
          } <- scenarios do
        assert expected_metadata ==
                 PhoenixConnParser.get_activity_metadata(action, %Plug.Conn{
                   conn
                   | params: params,
                     body_params: %{}
                 })
      end
    end

    test "should extract component id when applying a checks selection", %{
      conn: %Plug.Conn{} = conn
    } do
      host_id = Faker.UUID.v4()
      cluster_id = Faker.UUID.v4()

      checks = ["foo", "bar"]

      scenarios = [
        %{
          action: :cluster_checks_selected,
          params: %{:cluster_id => cluster_id},
          expected_metadata: %{:cluster_id => cluster_id, checks: checks}
        },
        %{
          action: :host_checks_selected,
          params: %{:id => host_id},
          expected_metadata: %{:host_id => host_id, checks: checks}
        },
        %{
          action: :host_checks_selected,
          params: %{:foo => "bar"},
          expected_metadata: %{:host_id => nil, checks: checks}
        },
        %{
          action: :cluster_checks_selected,
          params: %{:foo => "bar"},
          expected_metadata: %{:cluster_id => nil, checks: checks}
        }
      ]

      for %{
            action: action,
            params: params,
            expected_metadata: expected_metadata
          } <- scenarios do
        assert expected_metadata ==
                 PhoenixConnParser.get_activity_metadata(action, %Plug.Conn{
                   conn
                   | params: params,
                     body_params: %{
                       checks: checks
                     }
                 })
      end
    end

    @correlation_id Faker.UUID.v4()
    @host_id Faker.UUID.v4()
    @sap_system_id Faker.UUID.v4()
    @instance_number "00"
    for scenario <- [
          %{
            action: :host_cleanup_requested,
            conn_assigns: %{correlation_id: @correlation_id},
            path_params: %{"id" => @host_id},
            expected_metadata: %{correlation_id: @correlation_id, host_id: @host_id}
          },
          %{
            action: :sap_system_cleanup_requested,
            conn_assigns: %{correlation_id: @correlation_id},
            path_params: %{
              "id" => @sap_system_id,
              "instance_number" => @instance_number,
              "host_id" => @host_id
            },
            expected_metadata: %{
              correlation_id: @correlation_id,
              host_id: @host_id,
              instance_number: @instance_number,
              sap_system_id: @sap_system_id
            }
          },
          %{
            action: :database_cleanup_requested,
            conn_assigns: %{correlation_id: @correlation_id},
            path_params: %{
              "id" => @sap_system_id,
              "instance_number" => @instance_number,
              "host_id" => @host_id
            },
            expected_metadata: %{
              correlation_id: @correlation_id,
              host_id: @host_id,
              instance_number: @instance_number,
              sap_system_id: @sap_system_id
            }
          }
        ] do
      @scenario scenario
      test "should extract correlation_id from #{@scenario.action} action", %{
        conn: %Plug.Conn{} = conn
      } do
        assert Map.equal?(
                 @scenario.expected_metadata,
                 PhoenixConnParser.get_activity_metadata(@scenario.action, %Plug.Conn{
                   conn
                   | assigns: @scenario.conn_assigns,
                     path_params: @scenario.path_params
                 })
               )
      end
    end

    test "should extract operation metadata from requested operation", %{
      conn: %Plug.Conn{} = conn
    } do
      resource_id = Faker.UUID.v4()
      operation_id = Faker.UUID.v4()
      host_id = Faker.UUID.v4()
      body_params = %{"key" => "value"}
      instance_number = "00"

      # No need to add all operations. One operation per resource type is enough
      scenarios = [
        %{
          action: :application_instance_operation_requested,
          operation: :sap_instance_start,
          resource_field: :sap_system_id,
          additional_params: %{
            host_id: host_id,
            instance_number: instance_number
          }
        },
        %{
          action: :cluster_operation_requested,
          operation: :cluster_maintenance_change,
          resource_field: :cluster_id,
          additional_params: %{}
        },
        %{
          action: :host_operation_requested,
          operation: :saptune_solution_apply,
          resource_field: :host_id,
          additional_params: %{}
        },
        %{
          action: :cluster_host_operation_requested,
          operation: :pacemaker_enable,
          resource_field: :cluster_id,
          additional_params: %{
            host_id: host_id
          }
        },
        %{
          action: :cluster_host_operation_requested,
          operation: :pacemaker_disable,
          resource_field: :cluster_id,
          additional_params: %{
            host_id: host_id
          }
        },
        %{
          action: :cluster_host_operation_requested,
          operation: :cluster_host_start,
          resource_field: :cluster_id,
          additional_params: %{
            host_id: host_id
          }
        },
        %{
          action: :cluster_host_operation_requested,
          operation: :cluster_host_stop,
          resource_field: :cluster_id,
          additional_params: %{
            host_id: host_id
          }
        },
        %{
          action: :sap_system_operation_requested,
          operation: :sap_system_start,
          resource_field: :sap_system_id,
          additional_params: %{}
        },
        %{
          action: :database_operation_requested,
          operation: :database_start,
          resource_field: :database_id,
          additional_params: %{}
        }
      ]

      for %{
            action: action,
            operation: operation,
            resource_field: resource_field,
            additional_params: additional_params
          } <- scenarios do
        params = Map.merge(%{id: resource_id}, additional_params)

        expected_metadata =
          Map.merge(
            %{
              resource_field => resource_id,
              :operation => operation,
              :operation_id => operation_id,
              :params => body_params,
              :correlation_id => operation_id
            },
            additional_params
          )

        assert expected_metadata ==
                 PhoenixConnParser.get_activity_metadata(action, %Plug.Conn{
                   conn
                   | params: params,
                     body_params: body_params,
                     resp_body: Jason.encode!(%{operation_id: operation_id}),
                     assigns: %{operation: operation}
                 })
      end
    end

    for %{activity: activity} = scenario <- @bulk_operation_scenarios do
      @scenario scenario

      test "should extract bulk operation metadata for #{activity}", %{
        conn: %Plug.Conn{} = conn
      } do
        %{activity: activity, operation: operation, resource_field: resource_field} = @scenario

        bulk_operation_id = Faker.UUID.v4()
        params = %{"key" => "value"}

        [resource_id_1, resource_id_2] = [Faker.UUID.v4(), Faker.UUID.v4()]
        [operation_id_1, operation_id_2] = [Faker.UUID.v4(), Faker.UUID.v4()]
        failed_resource_id = Faker.UUID.v4()

        operations = [
          %{"resource_id" => resource_id_1, "operation_id" => operation_id_1},
          %{"resource_id" => resource_id_2, "operation_id" => operation_id_2}
        ]

        failed_requests = [%{"resource_id" => failed_resource_id, "reason" => ":amqp_error"}]

        assert %{
                 correlation_id: bulk_operation_id,
                 bulk_operation_id: bulk_operation_id,
                 operation: operation,
                 params: params,
                 operations: [
                   %{:operation_id => operation_id_1, resource_field => resource_id_1},
                   %{:operation_id => operation_id_2, resource_field => resource_id_2}
                 ],
                 failed_requests: [
                   %{:reason => ":amqp_error", resource_field => failed_resource_id}
                 ]
               } ==
                 PhoenixConnParser.get_activity_metadata(
                   activity,
                   %Plug.Conn{
                     conn
                     | body_params: %{params: params},
                       resp_body:
                         Jason.encode!(%{
                           bulk_operation_id: bulk_operation_id,
                           operations: operations,
                           failed_requests: failed_requests
                         }),
                       assigns: %{operation: operation}
                   }
                 )
      end
    end

    test "should extract personal access token data during creation", %{conn: %Plug.Conn{} = conn} do
      token_name = Faker.StarWars.character()
      pat_id = Faker.UUID.v4()

      assert %{name: token_name, id: pat_id} ==
               PhoenixConnParser.get_activity_metadata(
                 :personal_access_token_creation,
                 %Plug.Conn{
                   conn
                   | body_params: %{
                       name: token_name
                     },
                     resp_body: Jason.encode!(%{id: pat_id})
                 }
               )
    end

    test "should extract personal access token data during deletion", %{conn: %Plug.Conn{} = conn} do
      token_name = Faker.StarWars.character()
      jti = Faker.UUID.v4()

      assert %{jti: jti, name: token_name} ==
               PhoenixConnParser.get_activity_metadata(
                 :personal_access_token_deletion,
                 %Plug.Conn{
                   conn
                   | params: %{
                       jti: jti
                     },
                     assigns: %{
                       deleted_token: %{
                         name: token_name
                       }
                     }
                 }
               )
    end

    test "should extract personal access token data during deletion by admin", %{
      conn: %Plug.Conn{} = conn
    } do
      user_id = 1
      token_name = Faker.StarWars.character()
      pat_id = Faker.UUID.v4()

      assert %{user_id: user_id, id: pat_id, name: token_name} ==
               PhoenixConnParser.get_activity_metadata(
                 :personal_access_token_admin_deletion,
                 %Plug.Conn{
                   conn
                   | params: %{
                       id: user_id,
                       token_id: pat_id
                     },
                     assigns: %{
                       deleted_token: %{
                         name: token_name
                       }
                     }
                 }
               )
    end

    test "should mark a successfully sent test email as successful", %{conn: %Plug.Conn{} = conn} do
      assert %{result: :success} ==
               PhoenixConnParser.get_activity_metadata(:testing_alerting_settings, %Plug.Conn{
                 conn
                 | status: 200
               })
    end

    test "should extract the failure reason of a test email that could not be sent", %{
      conn: %Plug.Conn{} = conn
    } do
      detail =
        "Test email delivery failed: " <>
          inspect({:retries_exceeded, {:network_failure, ~c"localhost", {:error, :nxdomain}}})

      errors = %{
        errors: [
          %{
            title: "Unprocessable Entity",
            detail: detail
          }
        ]
      }

      for resp_body <- [Jason.encode!(errors), Jason.encode_to_iodata!(errors)] do
        assert %{
                 result: :failure,
                 reason: detail
               } ==
                 PhoenixConnParser.get_activity_metadata(:testing_alerting_settings, %Plug.Conn{
                   conn
                   | status: 422,
                     resp_body: resp_body
                 })
      end
    end
  end

  describe "check customization metadata" do
    setup do
      catalog_path = Path.join(System.tmp_dir!(), "checks-#{System.unique_integer([:positive])}")
      File.mkdir_p!(catalog_path)

      File.write!(Path.join(catalog_path, "cluster_check.yaml"), """
      id: cluster_check
      name: Test check
      group: Test
      description: Just a check
      remediation: Remediation text
      metadata:
        target_type: cluster
      facts:
        - name: jedi
          gatherer: wandalorian
      values:
        - name: expected_value
          default: 5
      expectations:
        - name: expectation
          expect: facts.jedi == values.expected_value
      """)

      original = Application.fetch_env!(:wanda, Wanda.Catalog)
      Application.put_env(:wanda, Wanda.Catalog, catalog_paths: [catalog_path])

      on_exit(fn ->
        Application.put_env(:wanda, Wanda.Catalog, original)
        File.rm_rf!(catalog_path)
      end)

      %{group_id: Faker.UUID.v4()}
    end

    test "should get the metadata of an applied customization", %{conn: conn, group_id: group_id} do
      conn = %{
        conn
        | params: %{check_id: "cluster_check", group_id: group_id},
          resp_body:
            Jason.encode!(%{
              values: [
                %{name: "value_1", value: "string_value"},
                %{name: "value_2", value: 1},
                %{name: "value_3", value: true}
              ]
            })
      }

      assert %{
               check_id: "cluster_check",
               group_id: ^group_id,
               target_type: "cluster",
               custom_values: [
                 %{name: "value_1", value: "string_value"},
                 %{name: "value_2", value: 1},
                 %{name: "value_3", value: true}
               ]
             } = PhoenixConnParser.get_activity_metadata(:check_customization_applied, conn)
    end

    test "should get the metadata of a reset customization", %{conn: conn, group_id: group_id} do
      conn = %{conn | params: %{check_id: "cluster_check", group_id: group_id}}

      assert %{check_id: "cluster_check", group_id: group_id, target_type: "cluster"} ==
               PhoenixConnParser.get_activity_metadata(:check_customization_reset, conn)
    end

    test "should use an unknown target type when the check is not in the catalog", %{
      conn: conn,
      group_id: group_id
    } do
      conn = %{conn | params: %{check_id: "not_existing", group_id: group_id}}

      assert %{target_type: "unknown"} =
               PhoenixConnParser.get_activity_metadata(:check_customization_reset, conn)
    end
  end

  defp scenario_setup(:api_key_generation, correlation_id) do
    key0 = UUID.uuid4()
    Process.put(:correlation_key, key0)
    key = Correlations.correlation_key(:api_key)
    Correlations.put_correlation_id(key, correlation_id)
  end

  defp scenario_setup(_, _), do: :ok

  defp assert_for_relevant_activity(assertion_function) do
    ActivityCatalog.connection_activities()
    |> Enum.filter(&(&1 != :login_attempt))
    |> Enum.each(fn activity -> assertion_function.(activity) end)
  end
end
