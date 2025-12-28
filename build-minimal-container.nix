# Minimal production container build script
# Usage from devenv shell: nix-build build-minimal-container.nix
#
# This builds a minimal container image (~134MB) with only:
# - glibc (runtime dependency)
# - cacert (SSL certificates)
# - nucleares-exporter binary (stripped and minified)
#
# The devenv.sh container system includes the full development environment (~7.2GB),
# so we build the minimal container separately using nixpkgs dockerTools directly.

# This file can be called as a function from devenv or standalone
{ pkgs ? import (builtins.fetchTarball {
    url = "https://github.com/NixOS/nixpkgs/archive/nixos-unstable.tar.gz";
  }) {}
}:

let
  # Build the binary first (same as devenv does)
  binaryDerivation = pkgs.stdenv.mkDerivation {
    name = "nucleares-exporter";
    src = ./.;

    nativeBuildInputs = [ pkgs.bun ];

    buildPhase = ''
      # Compile TypeScript to a single standalone binary
      bun build app/main.ts \
        --compile \
        --minify \
        --target=bun \
        --outfile=nucleares-exporter
    '';

    installPhase = ''
      mkdir -p $out/bin
      cp nucleares-exporter $out/bin/

      # Strip debug symbols to reduce size
      ${pkgs.binutils}/bin/strip $out/bin/nucleares-exporter
    '';
  };

  # Extract just the binary, breaking the dependency chain
  minimalBinary = pkgs.runCommand "nucleares-exporter-bin" {} ''
    mkdir -p $out/bin
    cp ${binaryDerivation}/bin/nucleares-exporter $out/bin/
  '';

in
pkgs.dockerTools.buildLayeredImage {
  name = "nucleares-exporter";
  tag = "latest";

  # Maximum 2 layers for optimal caching
  maxLayers = 2;

  # Minimal runtime contents
  contents = pkgs.buildEnv {
    name = "image-root";
    paths = [
      pkgs.glibc      # ~50MB - C library runtime
      pkgs.cacert     # ~1MB - SSL certificates
      minimalBinary   # ~85MB - stripped Bun binary
    ];
    pathsToLink = [ "/bin" ];
  };

  # Container configuration
  config = {
    Cmd = [ "/bin/nucleares-exporter" ];
    WorkingDir = "/";
    Env = [
      # Minimal environment - no devenv variables
    ];
  };
}
