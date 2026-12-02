# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.Plugs.EmbeddedWandaPlug do
  @moduledoc """
  Dispatches the requests belonging to the embedded wanda API
  (checks, groups and operations executions) to `WandaWeb.Router`.

  The path is not rewritten, so wanda's router keeps serving the very same routes it
  serves when running standalone, under the same domain as the rest of the Trento API.
  """

  @behaviour Plug

  import Plug.Conn

  @wanda_resources ["checks", "groups", "operations"]

  @impl true
  def init(opts), do: opts

  @impl true
  def call(%Plug.Conn{path_info: ["api", "v" <> _version, resource | _]} = conn, _opts)
      when resource in @wanda_resources do
    conn
    |> WandaWeb.Router.call(WandaWeb.Router.init([]))
    |> halt()
  end

  def call(conn, _opts), do: conn
end
