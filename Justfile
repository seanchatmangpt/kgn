test:
    npm test

build:
    npm run build

test-full:
    npm run test:all

test-watch:
    npm run test:watch

dev:
    npm run dev

polish:
    npm run lint && npm run typecheck

clean:
    npm run clean

ci: polish test-full
