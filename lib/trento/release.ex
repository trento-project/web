# SPDX-FileCopyrightText: SUSE LLC
# SPDX-License-Identifier: GPL-3.0-or-later

defmodule Trento.Release do
  @moduledoc """
  Used for executing DB release tasks when run in production without Mix
  installed.
  """

  require Logger

  alias Trento.Settings.{
    ActivityLogSettings,
    ApiKeySettings,
    SSOCertificatesSettings
  }

  @app :trento

  @saml_certificate_name "Trento SAML SP"

  def init do
    migrate()
    init_event_store()
    migrate_event_store()
    backfill_health_details()
    init_admin_user()
    init_default_api_key()
    init_default_activity_log_retention_time()
    maybe_init_saml(System.get_env("ENABLE_SAML", "false") == "true")
  end

  def migrate do
    load_app()

    for repo <- repos() do
      {:ok, _, _} = Ecto.Migrator.with_repo(repo, &Ecto.Migrator.run(&1, :up, all: true))
    end
  end

  def init_event_store do
    {:ok, _} = Application.ensure_all_started(:postgrex)
    {:ok, _} = Application.ensure_all_started(:ssl)

    load_app()

    config = Trento.EventStore.config()

    :ok = EventStore.Tasks.Init.exec(config, [])
  end

  def migrate_event_store do
    {:ok, _} = Application.ensure_all_started(:postgrex)
    {:ok, _} = Application.ensure_all_started(:ssl)

    load_app()

    config = Trento.EventStore.config()

    :ok = EventStore.Tasks.Migrate.exec(config, [])
  end

  def rollback(repo, version) do
    load_app()
    {:ok, _, _} = Ecto.Migrator.with_repo(repo, &Ecto.Migrator.run(&1, :down, to: version))
  end

  def dump_scenario(args) do
    load_app()

    Mix.Tasks.DumpScenario.run(args)
  end

  def prune_events(args) do
    load_app()

    Mix.Tasks.PruneEvents.run(args)
  end

  def backfill_health_details(opts \\ []) do
    load_app()

    Enum.each(
      [:postgrex, :ecto, :ssl, :eventstore, :commanded],
      &Application.ensure_all_started/1
    )

    Trento.Repo.start_link()
    Trento.Commanded.start_link()

    {:ok, task_supervisor} = Task.Supervisor.start_link()

    {:ok, _} = Trento.Release.Backfill.Hosts.backfill(task_supervisor, opts)
    {:ok, _} = Trento.Release.Backfill.Clusters.backfill(task_supervisor, opts)
    {:ok, _} = Trento.Release.Backfill.SapSystems.backfill(task_supervisor, opts)
    {:ok, _} = Trento.Release.Backfill.Databases.backfill(task_supervisor, opts)

    Supervisor.stop(task_supervisor)
    :ok
  end

  def init_admin_user do
    load_app()
    Enum.each([:postgrex, :ecto], &Application.ensure_all_started/1)
    Trento.Repo.start_link()

    admin_user = System.get_env("ADMIN_USER", "admin")
    admin_password = System.get_env("ADMIN_PASSWORD", "adminpassword")
    admin_email = System.get_env("ADMIN_EMAIL", "admin@trento.suse.com")

    %{id: admin_user_id} =
      %Trento.Users.User{}
      |> Trento.Users.User.changeset(%{
        username: admin_user,
        password: admin_password,
        confirm_password: admin_password,
        email: admin_email,
        enabled: true,
        fullname: "Trento Default Admin"
      })
      |> Trento.Repo.insert!(
        on_conflict: [set: [password_hash: Argon2.hash_pwd_salt(admin_password)]],
        conflict_target: :username
      )

    # Attach all:all ability
    %Trento.Abilities.UsersAbilities{}
    |> Trento.Abilities.UsersAbilities.changeset(%{user_id: admin_user_id, ability_id: 1})
    |> Trento.Repo.insert!(on_conflict: :nothing)
  end

  def init_default_api_key do
    load_app()
    Enum.each([:postgrex, :ecto], &Application.ensure_all_started/1)
    Trento.Repo.start_link()

    api_key_settings = Trento.Repo.one(ApiKeySettings.base_query())

    if !api_key_settings do
      %ApiKeySettings{}
      |> ApiKeySettings.changeset(%{
        jti: UUID.uuid4(),
        created_at: DateTime.utc_now()
      })
      |> Trento.Repo.insert!()
    end
  end

  def init_default_activity_log_retention_time do
    load_app()
    Enum.each([:postgrex, :ecto], &Application.ensure_all_started/1)
    Trento.Repo.start_link()

    Trento.Repo.insert!(ActivityLogSettings.with_default_retention_time(),
      on_conflict: :nothing,
      conflict_target: :type
    )
  end

  def maybe_init_saml(false), do: :ok

  def maybe_init_saml(true) do
    load_app()
    Enum.each([:postgrex, :ecto, :httpoison], &Application.ensure_all_started/1)
    Trento.Repo.start_link()
    Trento.Vault.start_link()

    trento_origin =
      System.get_env("TRENTO_WEB_ORIGIN") ||
        raise """
        environment variable TRENTO_WEB_ORIGIN is missing.
        For example: yourdomain.example.com
        """

    saml_dir = System.get_env("SAML_SP_DIR", "/etc/trento/saml")

    certificates_settings =
      Trento.Repo.one(SSOCertificatesSettings.base_query())

    {key_file, cert_file} =
      case certificates_settings do
        nil ->
          {key, cert} =
            create_certificates_content(
              @saml_certificate_name,
              [trento_origin]
            )

          %SSOCertificatesSettings{}
          |> SSOCertificatesSettings.changeset(%{
            name: @saml_certificate_name,
            key_file: key,
            certificate_file: cert
          })
          |> Trento.Repo.insert!()

          {key, cert}

        %SSOCertificatesSettings{key_file: :error, certificate_file: :error} ->
          raise """
          Error decrypting the SSO certificates.
          The used SECRET_KEY_BASE value might be different for the one used during the encryption.
          """

        %SSOCertificatesSettings{key_file: key, certificate_file: cert} ->
          {key, cert}
      end

    File.mkdir_p!(Path.join([saml_dir, "cert"]))
    File.write!(Path.join([saml_dir, "cert", "saml_key.pem"]), key_file)
    File.write!(Path.join([saml_dir, "cert", "saml.pem"]), cert_file)

    Logger.info(IO.ANSI.green() <> "Created certificate content:\n\n#{cert_file}")

    # Create metadata.xml file
    case get_saml_metadata_file(System.get_env()) do
      {:ok, content} ->
        File.write!(Path.join([saml_dir, "metadata.xml"]), content)

      {:error, :request_failure} ->
        raise "Error querying the provided SAML_METADATA_URL endpoint"

      {:error, :metadata_is_missing} ->
        raise "One of SAML_METADATA_URL or SAML_METADATA_CONTENT must be provided"
    end

    :ok
  end

  defp repos do
    Application.fetch_env!(@app, :ecto_repos)
  end

  defp load_app do
    Application.load(@app)
  end

  defp create_certificates_content(name, hostnames) do
    key = X509.PrivateKey.new_rsa(2048)

    cert =
      X509.Certificate.self_signed(key, "/CN=#{name}",
        extensions: [
          subject_alt_name: X509.Certificate.Extension.subject_alt_name(hostnames)
        ]
      )

    {X509.PrivateKey.to_pem(key), X509.Certificate.to_pem(cert)}
  end

  defp get_saml_metadata_file(%{"SAML_METADATA_URL" => metadata_url}) when metadata_url != "" do
    case HTTPoison.get(metadata_url) do
      {:ok, %HTTPoison.Response{status_code: 200, body: body}} ->
        {:ok, body}

      {:ok, _} ->
        {:error, :request_failure}

      {:error, _} ->
        {:error, :request_failure}
    end
  end

  defp get_saml_metadata_file(%{"SAML_METADATA_CONTENT" => metadata_content})
       when metadata_content != "" do
    {:ok, metadata_content}
  end

  defp get_saml_metadata_file(_) do
    {:error, :metadata_is_missing}
  end
end
