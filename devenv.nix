{ pkgs, lib, config, inputs, ... }:

{
  languages = {
    nix.enable = true;
    javascript= {enable=true; bun.enable = true;};
  };

  packages = with pkgs; [ git opencode claude-code curl ];
}
