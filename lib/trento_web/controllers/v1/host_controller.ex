# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.V1.HostController do
  use TrentoWeb, :controller
  use OpenApiSpex.ControllerSpecs
  use Trento.AI.ControllerSpecs

  alias Trento.Repo

  alias Trento.Support.OperationsHelper

  alias Trento.{
    Heartbeats,
    Hosts
  }

  alias Trento.Infrastructure.Prometheus

  require Trento.Operations.Enums.HostOperations, as: HostOperations
  require Trento.Operations.Enums.HostBulkOperations, as: HostBulkOperations

  alias Trento.Hosts.Projections.HostReadModel

  alias TrentoWeb.OpenApi.V1.Schema
  alias TrentoWeb.V1.ChecksScheduleJSON

  alias TrentoWeb.OpenApi.V1.Schema.{
    BadRequest,
    BulkOperationAccepted,
    Forbidden,
    NotFound,
    OperationAccepted,
    UnprocessableEntity
  }

  alias TrentoWeb.OpenApi.V1.Schema.Operations.{
    HostBulkRebootParams,
    SaptuneSolutionApplyParams,
    SaptuneSolutionBulkParams
  }

  require Logger

  @bulk_actions Map.new(
                  HostBulkOperations.values(),
                  &{OperationsHelper.to_bulk_operation(&1), &1}
                )
  @host_bulk_operations Map.keys(@bulk_actions)

  plug TrentoWeb.Plugs.LoadUserPlug when action not in [:heartbeat]

  plug Bodyguard.Plug.Authorize,
    policy: Trento.Hosts.Policy,
    action: {__MODULE__, :get_action},
    user: {Pow.Plug, :current_user},
    params: {__MODULE__, :get_policy_resource},
    fallback: TrentoWeb.FallbackController

  plug OpenApiSpex.Plug.CastAndValidate, json_render_error_v2: true

  plug TrentoWeb.Plugs.OperationsPolicyPlug,
       [
         policy: Trento.Operations.HostPolicy,
         resource: &__MODULE__.get_operation_host/1,
         operation: &__MODULE__.get_action/1,
         assigns_to: :host
       ]
       when action in HostOperations.values() or action in @host_bulk_operations

  action_fallback TrentoWeb.FallbackController

  operation :list,
    tags: ["Target Infrastructure", "MCP"],
    summary: "List hosts.",
    description:
      "Retrieves a comprehensive list of all hosts discovered on the target infrastructure, supporting monitoring and management tasks for administrators.",
    responses: [
      ok:
        {"Comprehensive list of all hosts discovered on the target infrastructure for monitoring and management.",
         "application/json", Schema.Host.HostsCollection}
    ]

  ai_tool :host_list, display_text: "List hosts"

  @spec list(Plug.Conn.t(), map) :: Plug.Conn.t()
  def list(conn, _) do
    hosts = Hosts.get_all_hosts()
    render(conn, :hosts, hosts: hosts)
  end

  operation :delete,
    summary: "Deregister a host.",
    description:
      "Removes a host agent from Trento, supporting infrastructure cleanup and resource management for administrators.",
    tags: ["Target Infrastructure"],
    parameters: [
      id: [
        in: :path,
        description:
          "Unique identifier of the host to be deregistered. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ]
    ],
    responses: [
      no_content: "The host has been deregistered.",
      not_found: NotFound.response(),
      unprocessable_entity: UnprocessableEntity.response()
    ]

  @spec delete(Plug.Conn.t(), map) :: Plug.Conn.t()
  def delete(conn, %{id: host_id}) do
    case Hosts.deregister_host(host_id) do
      :ok -> send_resp(conn, 204, "")
      {:error, error} -> {:error, error}
    end
  end

  operation :heartbeat,
    summary: "Signal that an agent is alive.",
    tags: ["Agent"],
    description:
      "Allows agents to signal their active status to Trento, supporting health monitoring and availability tracking for infrastructure management.",
    parameters: [
      id: [
        in: :path,
        description:
          "Unique identifier of the host agent sending the heartbeat signal. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ]
    ],
    responses: [
      no_content:
        "Heartbeat signal successfully updated for the host agent, supporting health monitoring and availability tracking.",
      not_found: NotFound.response(),
      bad_request: BadRequest.response(),
      unprocessable_entity: UnprocessableEntity.response()
    ]

  def heartbeat(conn, %{id: id}) do
    with :ok <- Heartbeats.heartbeat(id) do
      send_resp(conn, 204, "")
    end
  end

  operation :select_checks,
    summary: "Select Checks for a Host.",
    tags: ["Checks"],
    description:
      "Allows users to select which Checks are eligible for execution on a specific host within the target infrastructure, supporting custom validation workflows.",
    parameters: [
      id: [
        in: :path,
        description:
          "Unique identifier of the host for which Checks selection is being performed. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ]
    ],
    request_body: {"Checks Selection.", "application/json", Schema.Checks.ChecksSelectionRequest},
    responses: [
      accepted:
        "Selected checks for the host have been successfully collected and are ready for execution.",
      not_found: NotFound.response(),
      unprocessable_entity: UnprocessableEntity.response()
    ]

  def select_checks(conn, %{id: host_id}) do
    %{checks: checks} = OpenApiSpex.body_params(conn)

    with :ok <- Hosts.select_checks(host_id, checks) do
      conn
      |> put_status(:accepted)
      |> json(%{})
    end
  end

  operation :request_checks_execution,
    summary: "Request Checks Execution for a Host.",
    tags: ["Checks", "MCP"],
    description:
      "Initiates the execution of the most recently selected Checks for a specified host on the target infrastructure, enabling automated validation and compliance assessment.",
    parameters: [
      id: [
        in: :path,
        description:
          "Unique identifier of the host for which the Checks execution is being requested. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ]
    ],
    responses: [
      accepted:
        "Checks execution request for the specified host has been accepted and scheduled for processing.",
      not_found: NotFound.response(),
      unprocessable_entity: UnprocessableEntity.response()
    ]

  ai_tool :request_host_checks_execution,
    display_text: "Request checks execution for a host"

  def request_checks_execution(conn, %{id: host_id}) do
    with :ok <- Hosts.request_checks_execution(host_id) do
      conn
      |> put_status(:accepted)
      |> json(%{})
    end
  end

  operation :get_checks_schedule,
    summary: "Get the checks schedule of a host.",
    tags: ["Checks", "MCP"],
    description:
      "Returns the checks frequency settings in use for a host, whether they are the global ones, and when its checks run next.",
    parameters: [
      id: [
        in: :path,
        description: "Unique identifier of the host. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ]
    ],
    responses: [
      ok: {"The checks schedule of the host.", "application/json", Schema.Checks.ChecksSchedule},
      not_found: NotFound.response(),
      unprocessable_entity: UnprocessableEntity.response()
    ]

  ai_tool :host_checks_schedule,
    display_text: "Get the checks schedule of a host"

  def get_checks_schedule(conn, %{id: target_id}) do
    with {:ok, schedule} <- Trento.Checks.get_checks_schedule(:host, target_id) do
      conn
      |> put_view(json: ChecksScheduleJSON)
      |> render(:checks_schedule, schedule: schedule)
    end
  end

  operation :update_checks_schedule,
    summary: "Set the own checks schedule of a host.",
    tags: ["Checks"],
    description:
      "Creates or replaces the own checks frequency settings of a host, used instead of the global ones.",
    parameters: [
      id: [
        in: :path,
        description: "Unique identifier of the host. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ]
    ],
    request_body:
      {"The own checks schedule of the host.", "application/json",
       Schema.Checks.ChecksScheduleRequest, required: true},
    responses: [
      ok: {"The checks schedule of the host.", "application/json", Schema.Checks.ChecksSchedule},
      not_found: NotFound.response(),
      forbidden: Forbidden.response(),
      unprocessable_entity: UnprocessableEntity.response()
    ]

  def update_checks_schedule(conn, %{id: target_id}) do
    with {:ok, schedule} <-
           Trento.Checks.put_checks_schedule(:host, target_id, OpenApiSpex.body_params(conn)) do
      conn
      |> put_view(json: ChecksScheduleJSON)
      |> render(:checks_schedule, schedule: schedule)
    end
  end

  operation :delete_checks_schedule,
    summary: "Delete the own checks schedule of a host.",
    tags: ["Checks"],
    description:
      "Deletes the own checks frequency settings of a host, so that it follows the global ones again.",
    parameters: [
      id: [
        in: :path,
        description: "Unique identifier of the host. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ]
    ],
    responses: [
      no_content: "The host follows the global checks frequency settings.",
      not_found: NotFound.response(),
      forbidden: Forbidden.response(),
      unprocessable_entity: UnprocessableEntity.response()
    ]

  def delete_checks_schedule(conn, %{id: target_id}) do
    with {:ok, _} <- Trento.Checks.delete_checks_schedule(:host, target_id) do
      send_resp(conn, :no_content, "")
    end
  end

  @host_operations [
    %{
      operation: HostOperations.saptune_solution_apply(),
      summary: "Request saptune solution apply operation",
      description:
        "Request saptune solution apply operation on a host without already applied solution.",
      request_body: SaptuneSolutionApplyParams
    },
    %{
      operation: HostOperations.saptune_solution_change(),
      summary: "Request saptune solution change operation",
      description:
        "Request saptune solution change operation on a host to change an already existing solution by a new one.",
      request_body: SaptuneSolutionApplyParams
    },
    %{
      operation: HostOperations.reboot(),
      summary: "Request host reboot operation",
      description: "Request reboot operation to reboot a host.",
      request_body: nil
    }
  ]

  for %{
        operation: host_operation,
        summary: summary,
        description: description,
        request_body: request_body
      } <- @host_operations do
    @host_op host_operation

    operation @host_op,
      summary: summary,
      tags: ["Operations"],
      description: description,
      parameters: [
        id: [
          in: :path,
          description:
            "Unique identifier of the host on which the operation will be performed. This value must be a valid UUID string.",
          required: true,
          schema: %OpenApiSpex.Schema{
            type: :string,
            format: :uuid,
            example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
          }
        ]
      ],
      request_body:
        request_body &&
          {"Request containing parameters for the specified host operation.", "application/json",
           request_body},
      responses: [
        accepted: OperationAccepted.response(),
        not_found: NotFound.response(),
        forbidden: Forbidden.response(),
        unprocessable_entity: UnprocessableEntity.response()
      ]

    def unquote(host_operation)(conn, params) do
      request_operation(conn, params)
    end
  end

  @bulk_operations [
    %{
      operation: HostBulkOperations.reboot(),
      summary: "Request host reboot bulk operation",
      description:
        "Request reboot operation to reboot multiple hosts at once. The request is forbidden if any of the hosts is not authorized to run the operation. Otherwise, an individual operation is requested for every host.",
      request_body: HostBulkRebootParams
    },
    %{
      operation: HostBulkOperations.saptune_solution(),
      summary: "Request apply/change saptune solution bulk operation",
      description:
        "Request saptune solution operation to apply or change the saptune solution of multiple hosts at once. The solution is chosen per host based on its SAP workload and the requested solution family. A saptune solution apply operation is requested for hosts without an applied solution, and a change operation otherwise. The request is forbidden if any of the hosts is not authorized to run the operation, for example if it has no SAP workload.",
      request_body: SaptuneSolutionBulkParams
    }
  ]

  for %{
        operation: host_operation,
        summary: summary,
        description: description,
        request_body: request_body
      } <- @bulk_operations do
    @bulk_action OperationsHelper.to_bulk_operation(host_operation)

    operation @bulk_action,
      summary: summary,
      tags: ["Operations"],
      description: description,
      request_body:
        {"Request containing the hosts and the parameters for the specified host bulk operation.",
         "application/json", request_body, required: true},
      responses: [
        accepted: BulkOperationAccepted.response(),
        not_found: NotFound.response(),
        forbidden: Forbidden.response(),
        unprocessable_entity: UnprocessableEntity.response()
      ]

    def unquote(@bulk_action)(conn, params) do
      request_bulk_operation(conn, params)
    end
  end

  operation :query_metrics,
    summary: "Execute a PromQL query scoped to a host.",
    tags: ["Target Infrastructure", "MCP"],
    description:
      "Executes an arbitrary PromQL query against Prometheus, automatically injecting the host's agentID label into all vector selectors to scope results to the specified host. " <>
        "Supports both instant queries (default) and range queries (when 'from' and 'to' are provided).",
    parameters: [
      id: [
        in: :path,
        description:
          "Unique identifier of the host to scope the query to. This value must be a valid UUID string.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :uuid,
          example: "d59523fc-0497-4b1e-9fdd-14aa7cda77f1"
        }
      ],
      query: [
        in: :query,
        description:
          "A PromQL query expression. The host's agentID label will be automatically injected into all vector selectors.",
        required: true,
        schema: %OpenApiSpex.Schema{
          type: :string,
          example: "node_memory_MemTotal_bytes"
        }
      ],
      time: [
        in: :query,
        description:
          "Evaluation timestamp for instant queries. If not provided, the current time will be used.",
        required: false,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :"date-time",
          example: "2024-01-15T10:00:00Z"
        }
      ],
      from: [
        in: :query,
        description:
          "Start of the time range for range queries. When both 'from' and 'to' are provided, a range query is executed instead of an instant query.",
        required: false,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :"date-time",
          example: "2024-01-15T10:00:00Z"
        }
      ],
      to: [
        in: :query,
        description:
          "End of the time range for range queries. Must be provided together with 'from'.",
        required: false,
        schema: %OpenApiSpex.Schema{
          type: :string,
          format: :"date-time",
          example: "2024-01-15T12:00:00Z"
        }
      ]
    ],
    responses: [
      ok:
        {"Raw Prometheus query result scoped to the specified host.", "application/json",
         Schema.Prometheus.QueryResponse},
      unprocessable_entity: UnprocessableEntity.response()
    ]

  ai_tool :query_host_metrics, display_text: "Query Prometheus metrics for a host"

  def query_metrics(conn, %{id: host_id, query: query} = params) do
    result =
      case params do
        %{from: from, to: to} ->
          Prometheus.query_range(host_id, query, from, to)

        _ ->
          time = Map.get(params, :time, DateTime.utc_now())
          Prometheus.query(host_id, query, time)
      end

    case result do
      {:ok, %{"data" => %{"result" => query_results}}} ->
        json(conn, query_results)

      {:error, _reason} ->
        conn
        |> put_status(:internal_server_error)
        |> json(%{errors: [%{detail: "Prometheus query failed"}]})
    end
  end

  def get_action(conn) do
    action = Phoenix.Controller.action_name(conn)
    Map.get(@bulk_actions, action, action)
  end

  def get_policy_resource(_), do: HostReadModel

  def get_operation_host(%{body_params: %{host_ids: host_ids}}) do
    hosts =
      host_ids
      |> Hosts.get_hosts_by_ids()
      |> Repo.preload([:cluster, :application_instances, :database_instances])

    OperationsHelper.ensure_all_found(host_ids, hosts, "Hosts")
  end

  def get_operation_host(%{params: %{id: id}}) do
    HostReadModel
    |> Repo.get(id)
    |> Repo.preload([:cluster, :application_instances, :database_instances])
  end

  defp request_operation(%{assigns: %{host: host, operation: operation}} = conn, _)
       when operation in HostOperations.values() do
    %{id: host_id} = host
    body = OpenApiSpex.body_params(conn)

    with {:ok, operation_id} <- Hosts.request_operation(operation, host_id, body) do
      conn
      |> put_status(:accepted)
      |> json(%{operation_id: operation_id})
    end
  end

  defp request_bulk_operation(%{assigns: %{operation: operation}} = conn, _) do
    %{host_ids: host_ids} = body_params = OpenApiSpex.body_params(conn)
    params = Map.get(body_params, :params, %{})

    with {:ok, bulk_operation_id, operations, failed_requests} <-
           Hosts.request_bulk_operation(operation, host_ids, params) do
      conn
      |> put_status(:accepted)
      |> put_view(json: TrentoWeb.V1.OperationJSON)
      |> render(:bulk_operation_accepted,
        bulk_operation_id: bulk_operation_id,
        operations: operations,
        failed_requests: failed_requests
      )
    end
  end
end
