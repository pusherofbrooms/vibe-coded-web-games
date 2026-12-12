{
  description = "Static arcade games: Three.js rendering and isometric asset tools";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      forLinux = nixpkgs.lib.genAttrs [
        "x86_64-linux"
        "aarch64-linux"
      ];
      tools = forLinux (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          version = "0.187.0";
          three = pkgs.stdenvNoCC.mkDerivation {
            pname = "three";
            inherit version;
            src = pkgs.fetchurl {
              url = "https://registry.npmjs.org/three/-/three-${version}.tgz";
              hash = "sha256-/1QIMt7Qz+kZdk0ko9iPPioF8jMD+HZCPk+JOEHpByg=";
            };
            dontBuild = true;
            installPhase = ''
              mkdir -p "$out/node_modules/three"
              cp -r build examples src LICENSE package.json "$out/node_modules/three/"
            '';
          };
          bundle = pkgs.writeShellApplication {
            name = "arcade-bundle";
            runtimeInputs = [ pkgs.esbuild ];
            text = ''
              export NODE_PATH=${three}/node_modules
              license=$(< "$NODE_PATH/three/LICENSE")
              exec esbuild --bundle --platform=browser --format=iife --target=es2020 \
                --banner:js="/*! $license */" "$@"
            '';
          };
          serve = pkgs.writeShellApplication {
            name = "arcade-serve";
            runtimeInputs = [ pkgs.miniserve ];
            text = ''
              exec miniserve --interfaces 127.0.0.1 --port "''${PORT:-8080}" --index index.html .
            '';
          };
          web = with pkgs; [
            bundle
            serve
            nodejs
            esbuild
            chromium
            imagemagick
          ];
          art = with pkgs; [
            blender
            tiled
            meshoptimizer
            ktx-tools
            ffmpeg-headless
          ];
        in
        {
          shells = {
            default = pkgs.mkShellNoCC { packages = web; };
            art = pkgs.mkShellNoCC { packages = web ++ art; };
          };
          check =
            pkgs.runCommand "arcade-bundle-check"
              {
                nativeBuildInputs = [
                  bundle
                  pkgs.nodejs
                ];
              }
              ''
                cat > scene.js <<'JS'
                import { OrthographicCamera } from 'three';
                import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
                const camera = new OrthographicCamera(-2, 2, 2, -2);
                camera.position.set(1, 1, 1);
                camera.lookAt(0, 0, 0);
                if (!camera.isOrthographicCamera || !new GLTFLoader().parse) throw Error('Three.js unavailable');
                JS
                arcade-bundle scene.js --minify --outfile=game.js
                node game.js
                touch "$out"
              '';
        }
      );
    in
    {
      devShells = forLinux (system: tools.${system}.shells);
      checks = forLinux (system: {
        bundle = tools.${system}.check;
      });
      formatter = forLinux (system: nixpkgs.legacyPackages.${system}.nixfmt);
    };
}
