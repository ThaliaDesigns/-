FROM node:22-alpine
WORKDIR /app
COPY server ./server
COPY play ./play
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/server.cjs"]
