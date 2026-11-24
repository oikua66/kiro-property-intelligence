# Kiro Runtime. Build context = repository root (Coolify: Base Directory "/", Dockerfile "services/kiro-runtime/Dockerfile").
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl unzip ca-certificates bash \
 && apt-get clean
RUN useradd -m -u 10001 runtime
USER runtime
ENV HOME=/home/runtime PATH=/home/runtime/.local/bin:$PATH
RUN curl -fsSL https://cli.kiro.dev/install | bash && kiro-cli --version
WORKDIR /app
COPY --chown=runtime .kiro/agents ./.kiro/agents
COPY --chown=runtime .kiro/steering ./.kiro/steering
COPY --chown=runtime .kiro/skills ./.kiro/skills
COPY --chown=runtime mcp/engineering-calc ./mcp/engineering-calc
COPY --chown=runtime services/kiro-runtime/server.mjs ./server.mjs
ENV PORT=8080 REPO_DIR=/app
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.mjs"]
