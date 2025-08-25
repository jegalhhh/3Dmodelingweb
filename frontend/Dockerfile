FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* ./
RUN npm install || yarn || pnpm i
COPY . .
RUN npm run build || yarn build
EXPOSE 3000
CMD ["npm","run","start"]