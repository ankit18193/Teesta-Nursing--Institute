# Build the web target locally first. The Lambda image extends that tested artifact.
FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS sdk
WORKDIR /sdk
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM teesta-nursing-web:latest
USER root
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:1.0.1@sha256:1e5ab4d9242167500ed8a7bed8a79b448228aaa51cf382fb51fe4bf8a5f9a811 /lambda-adapter /opt/extensions/lambda-adapter
COPY --from=sdk /sdk/node_modules ./lambda/node_modules
COPY bootstrap.mjs runtime.mjs ./lambda/
RUN mv .next/cache .next/build-cache && ln -s /tmp/next-cache .next/cache
ENV AWS_LWA_PORT=3000 AWS_LWA_INVOKE_MODE=response_stream AWS_LWA_READINESS_CHECK_PATH=/ \
    AWS_LWA_READINESS_CHECK_HEALTHY_STATUS=200 HOME=/tmp
USER node
CMD ["node", "--import", "./lambda/bootstrap.mjs", "server.js"]
