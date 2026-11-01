ALTER TABLE "Endpoint" ADD COLUMN "requestValidation" JSONB NOT NULL DEFAULT '{"enabled":false,"allowUnknown":true,"fields":[]}';
ALTER TABLE "Endpoint" ADD CONSTRAINT "Endpoint_request_validation_object" CHECK (jsonb_typeof("requestValidation") = 'object');
