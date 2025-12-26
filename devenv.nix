{ pkgs, lib, config, inputs, ... }:

{
  languages = {
    nix.enable = true;
    javascript.bun.enable = true;
  };

  packages = with pkgs; [ git opencode claude-code curl ];
}
