# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.ActivityLog.QueueEventParserTest do
  @moduledoc false

  use ExUnit.Case, async: true
  use Trento.DataCase, async: true

  import Trento.Factory

  alias Trento.ActivityLog.Logger.Parser.QueueEventParser

  describe "operation completed" do
    test "should get actor if operation requested is logged" do
      %{operation_id: operation_id} = operation_completed = build(:operation_completed_v1)

      %{actor: actor} =
        insert(:activity_log_entry,
          type: "someresource_operation_requested",
          metadata: %{"operation_id" => operation_id}
        )

      assert actor ==
               QueueEventParser.get_activity_actor(:operation_completed, %{
                 queue_event: operation_completed
               })
    end

    test "should get default system actor if operation requested is not logged" do
      operation_completed = build(:operation_completed_v1)

      assert "system" ==
               QueueEventParser.get_activity_actor(:operation_completed, %{
                 queue_event: operation_completed
               })
    end

    test "should get default operation completed metadata if operation requested does not exist" do
      %{
        operation_id: operation_id,
        group_id: group_id,
        result: result
      } =
        operation_completed =
        build(:operation_completed_v1, operation_type: "saptuneapplysolution@v1")

      assert %{
               correlation_id: operation_id,
               operation_id: operation_id,
               resource_id: group_id,
               operation: :saptune_solution_apply,
               result: result
             } ==
               QueueEventParser.get_activity_metadata(:operation_completed, %{
                 queue_event: operation_completed
               })
    end

    test "should get operation completed metadata from operation requested" do
      %{
        operation_id: operation_id,
        group_id: group_id,
        result: result
      } =
        operation_completed =
        build(:operation_completed_v1, operation_type: "saptuneapplysolution@v1")

      insert(:activity_log_entry,
        type: "someresource_operation_requested",
        metadata: %{
          "operation_id" => operation_id,
          "key" => "value",
          "host_id" => group_id,
          "operation" => :saptune_solution_apply
        }
      )

      assert %{
               correlation_id: operation_id,
               operation_id: operation_id,
               host_id: group_id,
               operation: :saptune_solution_apply,
               result: result,
               key: "value"
             } ==
               QueueEventParser.get_activity_metadata(:operation_completed, %{
                 queue_event: operation_completed
               })
    end

    test "should get operation completed metadata from bulk operation requested only for its own operation" do
      %{operation_id: operation_id, result: result} =
        operation_completed =
        build(:operation_completed_v1, operation_type: "saptuneapplysolution@v1")

      bulk_operation_id = Faker.UUID.v4()
      cluster_id = Faker.UUID.v4()

      insert(:activity_log_entry,
        type: "someresource_bulk_operation_requested",
        metadata: %{
          "bulk_operation_id" => bulk_operation_id,
          "correlation_id" => bulk_operation_id,
          "params" => %{"key" => "value"},
          "operations" => [
            %{"cluster_id" => cluster_id, "name" => "my-cluster", "operation_id" => operation_id},
            %{
              "cluster_id" => Faker.UUID.v4(),
              "name" => "other-cluster",
              "operation_id" => Faker.UUID.v4()
            }
          ],
          "failed_requests" => [
            %{
              "cluster_id" => Faker.UUID.v4(),
              "name" => "failed-cluster",
              "reason" => ":amqp_error"
            }
          ]
        }
      )

      assert %{
               correlation_id: operation_id,
               bulk_operation_id: bulk_operation_id,
               operation_id: operation_id,
               cluster_id: cluster_id,
               name: "my-cluster",
               params: %{key: "value"},
               operation: :saptune_solution_apply,
               result: result
             } ==
               QueueEventParser.get_activity_metadata(:operation_completed, %{
                 queue_event: operation_completed
               })
    end

    test "should add error details if the operation failed" do
      %{
        operation_id: operation_id,
        group_id: group_id,
        result: result,
        details: {:error_details, %{step: failed_step, target_errors: target_errors}}
      } =
        operation_completed =
        build(:operation_completed_with_errors_v1, operation_type: "saptuneapplysolution@v1")

      assert %{
               correlation_id: operation_id,
               operation_id: operation_id,
               resource_id: group_id,
               operation: :saptune_solution_apply,
               result: result,
               failed_step: failed_step,
               errors: target_errors
             } ==
               QueueEventParser.get_activity_metadata(:operation_completed, %{
                 queue_event: operation_completed
               })
    end

    test "should add only failed step if target errors are empty" do
      %{
        operation_id: operation_id,
        group_id: group_id,
        result: result,
        details: {:error_details, %{step: failed_step}}
      } =
        operation_completed =
        build(:operation_completed_with_errors_v1,
          operation_type: "saptuneapplysolution@v1",
          target_errors: %{}
        )

      assert %{
               correlation_id: operation_id,
               operation_id: operation_id,
               resource_id: group_id,
               operation: :saptune_solution_apply,
               result: result,
               failed_step: failed_step
             } ==
               QueueEventParser.get_activity_metadata(:operation_completed, %{
                 queue_event: operation_completed
               })
    end

    test "should upgrade error message when operation request failed" do
      scenarios = [
        %{
          error: :TARGETS_MISSING,
          mapped_error: "The operation request failed because no valid target was specified"
        },
        %{
          error: :ARGUMENTS_MISSING,
          mapped_error:
            "The operation request failed because one or more mandatory arguments are missing"
        },
        %{
          error: :ALREADY_RUNNING,
          mapped_error:
            "The operation request cannot proceed due to concurrent operations executing on the selected target(s)"
        },
        %{
          error: :UNKNOWN,
          mapped_error: "The operation request terminated with an unexpected error"
        }
      ]

      for %{error: error, mapped_error: mapped_error} <- scenarios do
        %{
          operation_id: operation_id,
          group_id: group_id,
          result: result
        } =
          operation_completed =
          build(:operation_completed_with_failed_request_v1,
            operation_type: "saptuneapplysolution@v1",
            error: error
          )

        assert %{
                 correlation_id: operation_id,
                 operation_id: operation_id,
                 resource_id: group_id,
                 operation: :saptune_solution_apply,
                 result: result,
                 error: error,
                 reason: mapped_error
               } ==
                 QueueEventParser.get_activity_metadata(:operation_completed, %{
                   queue_event: operation_completed
                 })
      end
    end
  end

  test "should return 'system' by default" do
    assert "system" == QueueEventParser.get_activity_actor(:unknown, %{})
  end

  test "should return empty metadata in unknown event" do
    assert %{} == QueueEventParser.get_activity_metadata(:unknown, %{})
  end
end
