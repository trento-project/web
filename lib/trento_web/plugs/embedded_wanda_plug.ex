# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.Plugs.EmbeddedWandaPlug do
  @moduledoc """
  Dispatches the requests belonging to the embedded wanda API
  (checks, groups and operations executions) to `WandaWeb.Router`.

  The path is not rewritten, so wanda's router keeps serving the very same routes it
  serves when running standalone, under the same domain as the rest of the Trento API.

  The requests go through the same Pow based JWT authentication as the web API, so the
  authenticated user is available to the rest of the endpoint, i.e. the activity logging,
  as for any other request. The authorization is then enforced by wanda itself.
  """

  @behaviour Plug

  import Plug.Conn

  alias TrentoWeb.Plugs.AppJWTAuthPlug

  @wanda_resources ["checks", "groups", "operations"]

  @impl true
  def init(opts), do: Keyword.put(opts, :auth, AppJWTAuthPlug.init(otp_app: :trento))

  @impl true
  def call(%Plug.Conn{path_info: ["api", "v" <> _version, resource | _]} = conn, opts)
      when resource in @wanda_resources do
    conn
    |> AppJWTAuthPlug.call(Keyword.fetch!(opts, :auth))
    |> WandaWeb.Router.call(WandaWeb.Router.init([]))
    |> halt()
  end

  def call(conn, _opts), do: conn
end
