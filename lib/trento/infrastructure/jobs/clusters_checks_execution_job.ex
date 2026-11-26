# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Infrastructure.Jobs.ClustersChecksExecutionJob do
  @moduledoc """
  Requests the due checks executions of the clusters, see `Trento.Checks`.
  """

  use Oban.Worker, max_attempts: 1, unique: [period: :infinity, states: :incomplete]

  alias Trento.Infrastructure.Jobs

  @impl Oban.Worker
  def new(args, opts), do: super(args, Jobs.put_cron_minute(opts))

  @impl Oban.Worker
  def perform(%Oban.Job{scheduled_at: scheduled_at}) do
    Trento.Checks.request_due_executions(:cluster, scheduled_at)

    :ok
  end
end
