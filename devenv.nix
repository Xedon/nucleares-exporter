{
  pkgs,
  lib,
  config,
  inputs,
  ...
}:

{
  languages = {
    nix.enable = true;
    javascript = {
      enable = true;
      bun.enable = true;
    };
  };

  packages = with pkgs; [
    git
    opencode
    claude-code
    curl
  ];

  # Binary build output
  # Build with: devenv build outputs.nucleares-exporter-binary
  outputs.nucleares-exporter-binary = pkgs.stdenv.mkDerivation {
    name = "nucleares-exporter";
    src = ./.;

    nativeBuildInputs = [ pkgs.bun ];

    # CRITICAL: Disable automatic stripping by Nix
    # Stripping breaks Bun compiled binaries - removes symbols needed to execute embedded JS
    dontStrip = true;

    buildPhase = ''
      # Install production dependencies only
      bun install --frozen-lockfile --production

      # Compile with optimizations
      bun build app/main.ts \
        --compile \
        --minify \
        --target=bun \
        --outfile=nucleares-exporter
    '';

    installPhase = ''
      mkdir -p $out/bin
      cp nucleares-exporter $out/bin/
    '';
  };

  # Container image output (builds minimal 135MB production container)
  # Build with: devenv build outputs.nucleares-exporter-container
  # Load with: docker load < result
  outputs.nucleares-exporter-container = pkgs.dockerTools.buildLayeredImage {
    name = "nucleares-exporter";
    tag = "latest";

    # Minimal runtime contents
    contents = pkgs.buildEnv {
      name = "image-root";
      paths = [
        pkgs.glibc # ~50MB - C library runtime
        pkgs.cacert # ~1MB - SSL certificates
        # Use runCommand to break dependency chain and only include the binary
        (pkgs.runCommand "nucleares-exporter-bin" { } ''
          mkdir -p $out/bin
          cp ${config.outputs.nucleares-exporter-binary}/bin/nucleares-exporter $out/bin/
        '')
      ];
      pathsToLink = [ "/bin" ];
    };

    # Container configuration
    config = {
      Cmd = [ "/bin/nucleares-exporter" ];
      WorkingDir = "/";
      Env = [
        "EXPORTER_PORT=9090"
        "LOG_LEVEL=info"
        "LOG_FORMAT=json"
      ];
      ExposedPorts = {
        "9090/tcp" = { };
      };
    };
  };

  scripts = {
    dev.exec = "bun run --watch app/main.ts";
    test.exec = "bun test";
    test-watch.exec = "bun test --watch";
    lint.exec = "eslint .";
    format.exec = "prettier --write .";
    format-check.exec = "prettier --check .";
    build.exec = ''
      echo "Building binary..."
      binary_path=$(devenv build outputs.nucleares-exporter-binary)
      echo "Copying binary to current directory..."
      cp -f "$binary_path/bin/nucleares-exporter" nucleares-exporter
      echo "✓ Binary built and saved to: nucleares-exporter"
    '';
    build-container.exec = ''
      echo "Building container image..."
      container_path=$(devenv build outputs.nucleares-exporter-container)
      echo "Copying tarball to current directory..."
      cp -f "$container_path" nucleares-exporter.tar.gz
      echo "✓ Container built and saved to: nucleares-exporter.tar.gz"
      echo "  Load with: docker load < nucleares-exporter.tar.gz"
    '';
  };

  pre-commit.hooks = {
    prettier.enable = true;
    eslint.enable = true;
  };

  processes = {
    exporter.exec = "bun run app/main.ts";
  };
}
