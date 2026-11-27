# spyrosoft-codibly

## Getting started

### Prerequisites

- Docker
- Docker Compose


## Setup dev environment

Bellow instructions assume that docker is installed on linux host, hence the `-u $(id -u):$(id -g)` command to run commands
as the same user as the host user (so there are no permission issues with mounted volumes). Omit this option on Windows.
Follow them in the same order, and type them from inside the root of cloned repo  (the same dir where docker-compose.yaml is located).

Rename .env.template to .env and set up secure credentials.

Build docker images:

```shell
docker compose build
```

Run all normal services in detached mode:

```shell
docker compose up -d
```

Start frontend development server (Vite):

```shell
docker compose up node_frontend_dev -d
```

Start backend development server (NestJS):

```shell
docker compose up node_backend_dev -d
```

## Additional useful commands

Generating initial frontend structure with vite:

```shell
docker compose run --rm -i -u "$(id -u):$(id -g)" node_frontend_base npm create vite@latest
```

Generating initial backend structure with nestjs:

```shell
docker compose run --rm -i -u "$(id -u):$(id -g)" node_backend_base npx @nestjs/cli new . --package-manager npm --skip-git
```

Adding new frontend dependency (e.g. react-router):

```shell
docker compose run --rm -i -u "$(id -u):$(id -g)" node_frontend_base npm install react-router
```

Fixing frontend dependencies vulnerabilities:

```shell
docker compose run --rm -i -u "$(id -u):$(id -g)" node_frontend_base npm audit fix
```
