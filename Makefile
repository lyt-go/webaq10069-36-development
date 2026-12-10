.PHONY: install frontend build releases handover-api typecheck

install:
	cd frontend && npm ci

frontend:
	cd frontend && npm run dev

build:
	cd frontend && npm run build

releases:
	cd frontend && npm run build:releases

handover-api:
	node backend/handover-server.mjs

typecheck:
	cd frontend && npm run typecheck
