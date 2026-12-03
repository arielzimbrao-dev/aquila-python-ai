// The package identity read by the shared code (generated; technology-specific values live here).
export const PROFILE = {
  "pkg": "aquila-python-ai",
  "stack": "Python",
  "id": "python",
  "preset": "python",
  "version": "0.7.0",
  "ecosystem": "python",
  "cli": "node .aquila/bin/aquila.mjs",
  "install": "npx -y aquila-python-ai@latest sync",
  "framework": "python",
  "frameworkRange": ">=3.10",
  "lintPeers": {},
  "lint": {
    "engine": "ruff",
    "plugins": {},
    "jsx": false,
    "envAccess": [
      "os.environ",
      "os.getenv"
    ],
    "envHint": "read it in the settings/config module",
    "decoratorMetadata": false
  },
  "qa": {
    "environment": "dev",
    "database": null
  }
};
