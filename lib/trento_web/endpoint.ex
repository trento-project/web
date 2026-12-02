# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :trento

  # The session will be stored in the cookie, signed and encrypted,
  # this means its contents can be neither read nor tampered with.
  @session_options [
    store: :cookie,
    key: "_trento_key",
    signing_salt: "dboCmt4v",
    encryption_salt: "4lMFfd1O"
  ]

  socket "/live", Phoenix.LiveView.Socket, websocket: [connect_info: [session: @session_options]]
  socket "/socket", TrentoWeb.UserSocket, websocket: [connect_info: [:uri]]

  # Serve at "/" the static files from "priv/static" directory.
  #
  # You should set gzip to true if you are running phx.digest
  # when deploying your static files in production.
  plug Plug.Static,
    at: "/",
    from: :trento,
    gzip: false,
    only: TrentoWeb.static_paths()

  # Code reloading can be explicitly enabled under the
  # :code_reloader configuration of your endpoint.
  if code_reloading? do
    socket "/phoenix/live_reload/socket", Phoenix.LiveReloader.Socket
    plug Phoenix.LiveReloader
    plug Phoenix.CodeReloader
    plug Phoenix.Ecto.CheckRepoStatus, otp_app: :trento
  end

  plug TrentoWeb.Plugs.ActivityLoggingPlug

  plug Phoenix.LiveDashboard.RequestLogger,
    param_key: "request_logger",
    cookie_key: "request_logger"

  plug Plug.RequestId
  plug Plug.Telemetry, event_prefix: [:phoenix, :endpoint]

  plug Plug.Parsers,
    parsers: [:urlencoded, :multipart, :json],
    pass: ["*/*"],
    json_decoder: Phoenix.json_library()

  plug Plug.MethodOverride
  plug Plug.Head
  plug Plug.Session, @session_options
  plug Pow.Plug.Session, otp_app: :trento
  # TODO: change to something better than a Cookie
  plug PowPersistentSession.Plug.Cookie
  plug TrentoWeb.Plugs.EmbeddedWandaPlug
  plug TrentoWeb.Router
end
