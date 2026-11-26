# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Hosts do
  @moduledoc """
  Provides a set of functions to interact with hosts.
  """

  import Ecto.Query

  alias Trento.Repo

  alias Trento.Heartbeats.Heartbeat

  alias Trento.Hosts.Projections.{
    HostReadModel,
    SlesSubscriptionReadModel
  }

  alias Trento.Support.CommandedUtils
  alias Trento.Support.DateService
  alias Trento.Support.OperationsHelper

  alias Trento.Hosts.Commands.{
    RequestHostDeregistration,
    SelectHostChecks
  }

  alias Trento.Infrastructure.{
    Checks,
    Operations
  }

  alias Trento.Repo

  require Trento.Operations.Enums.HostOperations, as: HostOperations
  require Trento.Operations.Enums.HostBulkOperations, as: HostBulkOperations
  require Trento.Hosts.Enums.SaptuneSolutionFamily, as: SaptuneSolutionFamily

  require Logger

  @spec get_all_hosts(keyword()) :: [HostReadModel.t()]
  def get_all_hosts(opts \\ [])

  def get_all_hosts(where: where_clauses) do
    registered_hosts()
    |> where(^where_clauses)
    |> order_by(asc: :hostname)
    |> enrich_host_read_model_query()
    |> Repo.all()
    |> Repo.preload([:sles_subscriptions, :tags])
  end

  def get_all_hosts([]) do
    get_all_hosts(where: [])
  end

  @doc """
  Returns all hosts that are configured for Prometheus pull mode.
  Hosts with prometheus_mode set to :push are excluded as they push metrics directly.
  """
  @spec get_hosts_for_prometheus_targets :: [HostReadModel.t()]
  def get_hosts_for_prometheus_targets do
    get_all_hosts(where: [prometheus_mode: :pull])
  end

  @spec by_id(String.t()) :: {:ok, HostReadModel.t()} | {:error, :not_found}
  def by_id(id) do
    case Repo.get(HostReadModel, id) do
      %HostReadModel{} = host -> {:ok, host}
      nil -> {:error, :not_found}
    end
  end

  @spec get_host_by_id(Ecto.UUID.t()) :: HostReadModel.t() | nil
  def get_host_by_id(id) do
    HostReadModel
    |> where([h], h.id == ^id and is_nil(h.deregistered_at))
    |> enrich_host_read_model_query()
    |> Repo.one()
    |> Repo.preload([:sles_subscriptions, :tags])
  end

  @spec get_hosts_by_ids([String.t()]) :: [HostReadModel.t()]
  def get_hosts_by_ids(ids) do
    HostReadModel
    |> where([h], h.id in ^ids and is_nil(h.deregistered_at))
    |> Repo.all()
  end

  @doc """
  Whether a host is registered: listed by `get_all_hosts/1`. A host added to a cluster before
  its own registration was projected is not registered yet.
  """
  @spec registered?(Ecto.UUID.t()) :: boolean()
  def registered?(id) do
    registered_hosts()
    |> where([h], h.id == ^id)
    |> Repo.exists?()
  end

  @spec get_all_sles_subscriptions :: non_neg_integer()
  def get_all_sles_subscriptions do
    query =
      from s in SlesSubscriptionReadModel,
        join: h in HostReadModel,
        on: s.host_id == h.id,
        where: s.identifier == "SLES_SAP",
        where: is_nil(h.deregistered_at),
        select: count()

    case Repo.one(query) do
      nil ->
        0

      subscription_count ->
        subscription_count
    end
  end

  @spec select_checks(String.t(), [String.t()]) :: :ok | {:error, any}
  def select_checks(host_id, checks) do
    Logger.debug("Selecting checks, host: #{host_id}")

    with {:ok, command} <- SelectHostChecks.new(%{host_id: host_id, checks: checks}) do
      CommandedUtils.dispatch(command)
    end
  end

  @spec request_checks_execution(String.t()) :: :ok | {:error, any}
  def request_checks_execution(host_id) do
    query =
      from(h in HostReadModel,
        where: is_nil(h.deregistered_at) and h.id == ^host_id
      )

    case Repo.one(query) do
      %HostReadModel{} = host ->
        Logger.debug("Requesting checks execution, host: #{host_id}")

        maybe_request_checks_execution(host)

      nil ->
        Logger.error("Requested checks execution for a non-existing host: #{host_id}")

        {:error, :not_found}
    end
  end

  @spec deregister_host(Ecto.UUID.t(), DateService) ::
          :ok | {:error, :host_alive} | {:error, :host_not_registered}
  def deregister_host(host_id, date_service \\ DateService) do
    CommandedUtils.correlated_dispatch(
      RequestHostDeregistration.new!(%{host_id: host_id, requested_at: date_service.utc_now()})
    )
  end

  def by_host_id(host_id) do
    case HostReadModel
         |> where([h], h.id == ^host_id and is_nil(h.deregistered_at))
         |> Repo.one() do
      nil -> {:error, :not_found}
      host -> {:ok, host}
    end
  end

  @spec request_operation(atom(), String.t(), map()) :: {:ok, String.t()} | {:error, any}
  def request_operation(operation, host_id, params)
      when operation in HostOperations.values() do
    operation_id = UUID.uuid4()

    case Operations.request_operation(
           operation_id,
           host_id,
           Operations.map_operation(operation),
           [%{agent_id: host_id, arguments: params}]
         ) do
      :ok -> {:ok, operation_id}
      error -> error
    end
  end

  def request_operation(_, _, _), do: {:error, :operation_not_found}

  @spec request_bulk_operation(atom(), [String.t()], map()) ::
          {:ok, String.t(), [%{resource_id: String.t(), operation_id: String.t()}],
           [%{resource_id: String.t(), reason: any}]}
          | {:error, any}
  def request_bulk_operation(
        HostBulkOperations.saptune_solution(),
        host_ids,
        %{solution_family: solution_family}
      )
      when solution_family in SaptuneSolutionFamily.values() do
    hosts =
      host_ids
      |> get_hosts_by_ids()
      |> Repo.preload([:application_instances, :database_instances])
      |> Map.new(&{&1.id, &1})

    OperationsHelper.do_bulk_requests(host_ids, fn host_id ->
      case Map.fetch(hosts, host_id) do
        {:ok, %HostReadModel{database_instances: [], application_instances: []}} ->
          {:error, :sap_workload_not_present}

        {:ok, host} ->
          request_operation(
            get_saptune_solution_operation(host),
            host_id,
            %{solution: map_saptune_solution(host, solution_family)}
          )

        :error ->
          {:error, :not_found}
      end
    end)
  end

  def request_bulk_operation(
        HostBulkOperations.saptune_solution(),
        _,
        _
      ),
      do: {:error, :invalid_params}

  def request_bulk_operation(operation, host_ids, params)
      when operation in HostBulkOperations.values() do
    OperationsHelper.do_bulk_requests(
      host_ids,
      &request_operation(operation, &1, params)
    )
  end

  def request_bulk_operation(_, _, _), do: {:error, :operation_not_found}

  @spec saptune_solution_applied?(HostReadModel.t()) :: boolean()
  def saptune_solution_applied?(%HostReadModel{
        saptune_status: %{applied_solution: applied_solution}
      })
      when not is_nil(applied_solution),
      do: true

  def saptune_solution_applied?(_), do: false

  defp registered_hosts,
    do: where(HostReadModel, [h], not is_nil(h.hostname) and is_nil(h.deregistered_at))

  @spec enrich_host_read_model_query(Ecto.Query.t()) :: Ecto.Query.t()
  defp enrich_host_read_model_query(query) do
    query
    |> join(:left, [h], hb in Heartbeat, on: type(h.id, :string) == hb.agent_id)
    |> select_merge([h, hb], %{last_heartbeat_timestamp: hb.timestamp})
  end

  defp maybe_request_checks_execution(%{selected_checks: []}), do: {:error, :no_checks_selected}

  defp maybe_request_checks_execution(%{
         id: host_id,
         selected_checks: selected_checks,
         arch: arch,
         provider: provider
       }) do
    Checks.request_execution(
      UUID.uuid4(),
      host_id,
      %Checks.HostExecutionEnv{arch: arch, provider: provider},
      [%{host_id: host_id}],
      selected_checks,
      :host
    )
  end

  # get_saptune_solution_operation/1 returns the operation to request between
  # saptune_solution_apply and saptune_solution_change based on if a Saptune solution
  # is already applied or not.
  @spec get_saptune_solution_operation(HostReadModel.t()) :: atom()
  defp get_saptune_solution_operation(%HostReadModel{} = host) do
    if saptune_solution_applied?(host) do
      HostOperations.saptune_solution_change()
    else
      HostOperations.saptune_solution_apply()
    end
  end

  # The 2nd and 3rd elements of the key tell whether the host has database and application
  # instances respectively.
  @saptune_solutions %{
    {SaptuneSolutionFamily.netweaver(), true, false} => "HANA",
    {SaptuneSolutionFamily.netweaver(), false, true} => "NETWEAVER",
    {SaptuneSolutionFamily.netweaver(), true, true} => "NETWEAVER+HANA",
    {SaptuneSolutionFamily.s4hana(), true, false} => "S4HANA-DBSERVER",
    {SaptuneSolutionFamily.s4hana(), false, true} => "S4HANA-APPSERVER",
    {SaptuneSolutionFamily.s4hana(), true, true} => "S4HANA-APP+DB"
  }

  # map_saptune_solution/2 maps the Saptune solution to apply/change based on the requested Saptune
  # family and the number of database and application instances running in the host.
  @spec map_saptune_solution(HostReadModel.t(), SaptuneSolutionFamily.t()) :: String.t()
  defp map_saptune_solution(
         %HostReadModel{
           database_instances: db_instances,
           application_instances: app_instances
         },
         family
       ),
       do: Map.fetch!(@saptune_solutions, {family, db_instances != [], app_instances != []})
end
