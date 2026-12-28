# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Repo.Migrations.AddTargetTypeToChecksExecutionRequestsKey do
  use Ecto.Migration

  def change do
    execute(
      "ALTER TABLE checks_execution_requests DROP CONSTRAINT checks_execution_requests_pkey, ADD PRIMARY KEY (target_id, target_type)",
      "ALTER TABLE checks_execution_requests DROP CONSTRAINT checks_execution_requests_pkey, ADD PRIMARY KEY (target_id)"
    )
  end
end
