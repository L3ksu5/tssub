FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm i --omit=dev
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
EXPOSE 3001
# NOTE: migrations are expected to be executed separately (see DEPLOYMENT.md)
CMD ["node","src/server.js"]
