FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# LibreOffice lays out uploaded Word and Excel invoices, so that an e-invoice can show the customer's
# own page. The fonts stand in for the usual Windows ones. Without them the app uses its standard page.
RUN apk add --no-cache libreoffice-writer libreoffice-calc font-liberation font-carlito font-dejavu

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .
RUN mkdir -p data/uploads && chown -R node:node data

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
