# Kiro Runtime. Build context = repository root (Coolify: Base Directory "/", Dockerfile "services/kiro-runtime/Dockerfile").
# Kiro sign-in (GitHub, device flow) is stored in the volume mounted at /data (HOME=/data), so it survives redeploys.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl unzip ca-certificates bash util-linux \
 && apt-get clean
# kiro-cli is installed system-wide (/usr/local/bin) by the official installer: Q_INSTALL_GLOBAL=1 runs it as root, outside the volume.
RUN curl -fsSL https://cli.kiro.dev/install -o /tmp/kiro-install.sh \
 && Q_INSTALL_GLOBAL=1 KIRO_CLI_INSTALL_GLOBAL=1 bash /tmp/kiro-install.sh --no-modify-path --force \
 && rm /tmp/kiro-install.sh && kiro-cli --version
RUN useradd -u 10001 -d /data -M runtime && mkdir -p /data
ENV HOME=/data PORT=8080 REPO_DIR=/app
WORKDIR /app
COPY .kiro/agents ./.kiro/agents
COPY .kiro/steering ./.kiro/steering
COPY .kiro/skills ./.kiro/skills
COPY mcp/engineering-calc ./mcp/engineering-calc
COPY scripts/hook-tool-use.mjs ./scripts/hook-tool-use.mjs
COPY services/kiro-runtime/server.mjs ./server.mjs
COPY services/kiro-runtime/entrypoint.sh /entrypoint.sh
RUN chmod 755 /entrypoint.sh
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "server.mjs"]
