FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY server.js ./
COPY public ./public

ENV NODE_ENV=production
# Render는 PORT 환경변수를 넣어 준다 (없으면 10000)
ENV PORT=10000
EXPOSE 10000

CMD ["node", "server.js"]
