-- Initialize database for NFT Marketplace

-- Set search path
SET search_path TO public;

-- Make nftuser the owner of the public schema
ALTER SCHEMA public OWNER TO nftuser;

-- Grant all privileges on the schema
GRANT ALL PRIVILEGES ON SCHEMA public TO nftuser;

-- Grant all privileges on all existing tables and sequences
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO nftuser;

GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO nftuser;

GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO nftuser;

-- Set default privileges for future objects created by nftuser
ALTER DEFAULT PRIVILEGES FOR USER nftuser IN SCHEMA public
GRANT ALL PRIVILEGES ON TABLES TO nftuser;

ALTER DEFAULT PRIVILEGES FOR USER nftuser IN SCHEMA public
GRANT ALL PRIVILEGES ON SEQUENCES TO nftuser;

ALTER DEFAULT PRIVILEGES FOR USER nftuser IN SCHEMA public
GRANT ALL PRIVILEGES ON FUNCTIONS TO nftuser;