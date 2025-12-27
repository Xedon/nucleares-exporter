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

  scripts = {
    dev.exec = "bun run --watch app/main.ts";
    test.exec = "bun test";
    test-watch.exec = "bun test --watch";
    lint.exec = "eslint .";
    format.exec = "prettier --write .";
    format-check.exec = "prettier --check .";
    build.exec = "bun build app/main.ts --compile --outfile nucleares-exporter";
  };

  pre-commit.hooks = {
    prettier.enable = true;
    eslint.enable = true;
  };

  processes = {
    exporter.exec = "bun run app/main.ts";
  };

  containers.nucleares-exporter = {
    name = "nucleares-exporter";
    startupCommand = config.processes.exporter.exec;
    copyToRoot = pkgs.buildEnv {
      name = "nucleares-exporter-root";
      paths = with pkgs; [
        coreutils
        bash
        config.languages.javascript.package
      ];
      pathsToLink = [ "/bin" ];
    };
  };
}
