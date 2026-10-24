FROM node:22-bookworm-slim AS node
FROM ghcr.io/astral-sh/uv:0.9.5 AS uv
FROM rust:1-bookworm

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev \
    libssl-dev libssh2-1-dev patchelf nginx ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx
COPY --from=uv /uv /usr/local/bin/uv

# Use a relocatable Linux Python, including its standard library and packages.
RUN uv python install 3.12 --install-dir /opt/python --no-bin \
    && cp -a /opt/python/cpython-3.12.*-linux-x86_64-gnu /opt/python-dist
# This interpreter is an isolated application resource, not the OS Python.
RUN uv pip install --system --break-system-packages --python /opt/python-dist/bin/python3 \
    jupyter_client ipykernel websockets pg8000 pymysql oracledb

WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN mkdir -p src-tauri/.linux-resources/nginx-linux/conf \
    && cp -a /opt/python-dist src-tauri/.linux-resources/python-dist \
    && cp /usr/sbin/nginx src-tauri/.linux-resources/nginx-linux/nginx \
    && cp /etc/nginx/mime.types src-tauri/.linux-resources/nginx-linux/conf/ \
    && cp /usr/share/doc/nginx/copyright src-tauri/.linux-resources/nginx-linux/LICENSE \
    && cp scripts/linux/nginx.conf src-tauri/.linux-resources/nginx-linux/conf/nginx.conf

# Keep build artifacts in the image; only the finished packages are copied out.
ENV CARGO_BUILD_JOBS=4
RUN --mount=type=cache,id=dev-toolbox-cargo-registry,target=/usr/local/cargo/registry \
    --mount=type=cache,id=dev-toolbox-linux-target,target=/build/src-tauri/target \
    npm run build:deb \
    && mkdir -p /packages \
    && cp src-tauri/target/release/bundle/deb/*.deb /packages/
CMD ["sh", "-c", "cp /packages/*.deb /output/"]
