
import ssl

import jwt
from jwt import PyJWKClient
from jwt.exceptions import InvalidTokenError, PyJWKClientError

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer


ISSUER = "https://localhost:9443/oauth2/token"
JWKS_URL = "https://localhost:9443/oauth2/jwks"


# Local development only.
# WSO2 IS 7.3.0 currently issues access tokens with the
# TaskFlow OAuth client ID as the audience.
#
# The registered TaskFlow API identifier is:
# http://localhost:8000
#
# Before production deployment, configure and validate
# an API-specific audience.
API_AUDIENCE = "c6xw2HdNgef6OmAQqZFX5Khdsaca"

REQUIRED_SCOPE = "tasks"

bearer_scheme = HTTPBearer(auto_error=False)


# LOCAL DEVELOPMENT ONLY:
# WSO2 uses a self-signed TLS certificate.
# This bypass must be removed for deployment.
local_ssl_context = ssl._create_unverified_context()

jwks_client = PyJWKClient(
    JWKS_URL,
    cache_jwk_set=True,
    lifespan=300,
    ssl_context=local_ssl_context,
)


def unauthorized():
    raise HTTPException(
        status_code=401,
        detail="Invalid or missing access token",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
) -> str:

    if credentials is None:
        unauthorized()

    token = credentials.credentials

    try:
        signing_key = jwks_client.get_signing_key_from_jwt(token)

        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=ISSUER,
            audience=API_AUDIENCE,
            options={
                "require": ["iss", "sub", "aud", "exp", "iat"],
            },
        )


        # Only accept JWT access tokens from our registered TaskFlow client.
        token_header = jwt.get_unverified_header(token)

        if token_header.get("typ") != "at+jwt":
            unauthorized()

        if payload.get("client_id") != API_AUDIENCE:
            unauthorized()

        if payload.get("azp") != API_AUDIENCE:
            unauthorized()




    except (InvalidTokenError, PyJWKClientError):
        unauthorized()



    subject = payload.get("sub")

    if not isinstance(subject, str) or not subject.strip():
        unauthorized()

    scope_claim = payload.get("scope", "")

    if isinstance(scope_claim, str):
        scopes = set(scope_claim.split())
    elif isinstance(scope_claim, list):
        scopes = set(scope_claim)
    else:
        scopes = set()

    if REQUIRED_SCOPE not in scopes:
        raise HTTPException(
            status_code=403,
            detail="Missing required tasks scope",
        )

    return f"{ISSUER}|{subject}"
