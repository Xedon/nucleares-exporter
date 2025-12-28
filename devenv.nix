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

  # NOTE: Container building is done via build-minimal-container.nix
  #
  # devenv's container system includes the full development environment (~7.2GB).
  # For production, use the standalone build script instead:
  #
  #   nix-build build-minimal-container.nix
  #
  # This produces a minimal 135MB container with only:
  # - glibc (runtime dependency)
  # - cacert (SSL certificates)
  # - nucleares-exporter binary (stripped and minified)
  #
  # The resulting tarball can be loaded into Docker/Podman:
  #   docker load < /nix/store/.../nucleares-exporter.tar.gz
}
