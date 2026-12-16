# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule TrentoWeb.PageController do
  use TrentoWeb, :controller

  alias Trento.AI.LLMRegistry
  alias Trento.Settings

  require Logger

  @version Mix.Project.config()[:version]

  def index(conn, _params) do
    check_service_base_url = Application.fetch_env!(:trento, :checks_service)[:base_url]
    charts_enabled = Application.fetch_env!(:trento, Trento.Charts)[:enabled]
    deregistration_debounce = Application.fetch_env!(:trento, :deregistration_debounce)
    admin_username = Application.fetch_env!(:trento, :admin_user)
    installation_id = Settings.get_installation_id()
    installation_method = Application.fetch_env!(:trento, :analytics)[:installation_method]
    analytics_enabled = Application.fetch_env!(:trento, :analytics)[:enabled]
    operations_enabled = Application.fetch_env!(:trento, :operations_enabled)
    ai_enabled = Trento.AI.enabled?()

    {sso_enabled, callback_url, login_url, enrollment_url} = sso_details()

    render(conn, :index,
      check_service_base_url: check_service_base_url,
      charts_enabled: charts_enabled,
      deregistration_debounce: deregistration_debounce,
      admin_username: admin_username,
      installation_id: installation_id,
      installation_method: installation_method,
      analytics_enabled: analytics_enabled,
      sso_enabled: sso_enabled,
      sso_login_url: login_url,
      sso_callback_url: callback_url,
      sso_enrollment_url: enrollment_url,
      operations_enabled: operations_enabled,
      ai_enabled: ai_enabled,
      ai_providers: get_normalized_ai_providers(),
      version: @version,
      layout: false
    )
  end

  def sso_authorize(conn, %{"provider" => provider}) do
    with sso_provider when sso_provider in [:oidc, :oauth2] <- sso_provider(),
         ^provider <- "#{sso_provider}_local",
         callback_url = Application.fetch_env!(:trento, sso_provider)[:callback_url],
         {:ok, login_url, conn} <- PowAssent.Plug.authorize_url(conn, provider, callback_url) do
      conn
      |> put_session(:sso_session_params, conn.private[:pow_assent_session_params])
      |> redirect(external: login_url)
    else
      {:error, error, conn} ->
        Logger.error("could not start the #{provider} authorization: #{format_error(error)}")
        send_resp(conn, :bad_gateway, "Could not reach the identity provider")

      _ ->
        send_resp(conn, :not_found, "Not Found")
    end
  end

  defp format_error(%Assent.HTTPAdapter.ServerUnreachableError{} = error),
    do: Exception.message(error)

  defp format_error(%module{}), do: inspect(module)
  defp format_error(error), do: inspect(error)

  defp sso_details, do: sso_details_for_provider(sso_provider())

  defp sso_provider do
    cond do
      Application.fetch_env!(:trento, :oidc)[:enabled] ->
        :oidc

      Application.fetch_env!(:trento, :oauth2)[:enabled] ->
        :oauth2

      Application.fetch_env!(:trento, :saml)[:enabled] ->
        :saml

      true ->
        nil
    end
  end

  defp sso_details_for_provider(nil), do: {false, "", "", ""}

  defp sso_details_for_provider(:saml) do
    idp_id = Application.fetch_env!(:trento, :saml)[:idp_id]
    callback_url = Application.fetch_env!(:trento, :saml)[:callback_url]
    login_url = ~p"/sso/auth/signin/#{idp_id}?target_url=#{URI.encode_www_form(callback_url)}"
    enrollment_url = ~p"/api/session/saml_local/saml_callback"

    {true, callback_url, login_url, enrollment_url}
  end

  defp sso_details_for_provider(provider) do
    full_callback_url = Application.fetch_env!(:trento, provider)[:callback_url]
    enrollment_provider = "#{provider}_local"

    %URI{path: callback_url} =
      URI.parse(full_callback_url)

    login_url = ~p"/auth/#{enrollment_provider}/authorize"
    enrollment_url = ~p"/api/session/#{enrollment_provider}/callback"

    {true, callback_url, login_url, enrollment_url}
  end

  defp get_normalized_ai_providers do
    LLMRegistry.providers()
    |> Enum.map(fn provider ->
      {provider, LLMRegistry.get_provider_models(provider)}
    end)
    |> Enum.into(%{})
  end
end
