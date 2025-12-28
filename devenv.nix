{ pkgs, lib, config, inputs, ... }:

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
  outputs.nucleares-exporter-binary = pkgs.stdenv.mkDerivation {
    name = "nucleares-exporter";
    src = ./.;

    nativeBuildInputs = [ pkgs.bun ];

    buildPhase = ''
      # Copy package files
      cp package.json bun.lockb ./

      # Install production dependencies only
      bun install --frozen-lockfile --production

      # Compile with optimizations
      bun build \
        --compile \
        --minify \
        --target=bun \
        --outfile=nucleares-exporter \
        app/main.ts

      # Strip debug symbols
      strip nucleares-exporter
    '';

    installPhase = ''
      mkdir -p $out/bin
      cp nucleares-exporter $out/bin/
    '';
  };

  scripts = {
    dev.exec = "bun run --watch app/main.ts";
    test.exec = "bun test";
    test-watch.exec = "bun test --watch";
    lint.exec = "eslint .";
    format.exec = "prettier --write .";
    format-check.exec = "prettier --check .";
    build.exec = "bun build app/main.ts --compile --minify --target=bun --outfile nucleares-exporter && strip nucleares-exporter";
  };

  pre-commit.hooks = {
    prettier.enable = true;
    eslint.enable = true;
  };

  processes = {
    exporter.exec = "bun run app/main.ts";
  };

  # Optimized container with layered image
  containers.nucleares-exporter = {
    name = "nucleares-exporter";
    tag = "latest";

    # Minimal container with layered caching
    copyToRoot = pkgs.buildEnv {
      name = "image-root";
      paths = [
        # Layer 1: Minimal runtime dependencies (stable, ~10-15MB)
        pkgs.glibc
        pkgs.cacert  # SSL certificates for HTTPS
        # Layer 2: Compiled binary (changes frequently, ~100MB)
        config.outputs.nucleares-exporter-binary
      ];
      pathsToLink = [ "/bin" ];
    };

    config = {
      Entrypoint = [ "/bin/nucleares-exporter" ];
      Env = [
        "EXPORTER_PORT=9090"
        "LOG_LEVEL=info"
        "LOG_FORMAT=json"
      ];
      ExposedPorts = {
        "9090/tcp" = {};
      };
      # No WorkingDir, Cmd, or User - minimal configuration
    };
  };
}
