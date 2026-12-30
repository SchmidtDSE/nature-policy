# Partner flavour

`site.yaml` serves the landing page and the app behind a shared username and password at https://nature-policy-private.nrp-nautilus.io, in the `schmidtdse` namespace. It has been deployed since 2026-12-29. It holds no partner data until the checks below pass. The design is under "Partner flavour" in `plan.md`.

nginx checks the password itself, with GLEN's shared `auth-basic.conf`, so there is no separate sign-in service.

## Differences from the public site

- **Chat:** it is off. `config.json` names no model service, and `/api/llm/` answers 404.
- **Uploads:** they are not stored. `/api/uploads` answers 404, and an uploaded file stays in the page. The pod replaces the app's statements that files are stored when it starts, and does not start if one remains, so a change to that wording in `app/` needs a matching change in `site.yaml`. The layer panel reports that the upload failed, although the report runs on the file.
- **Queries:** the app's query address is rewritten to this site's own `/api/mcp`. The pod does not start if a page still names the public site's.
- **Cross-origin requests:** they are not allowed.
- **Exports:** they still go to the public bucket, as on the public site, because this site uses the query server's `public` token. The `/exports/` route is in place, but it serves private files only once the site has its own token and private store.

## Prerequisites

1. **Query server access.** The query server and its proxy admit named apps only. `nature-policy-private` has to be added in SchmidtDSE/geo-query to `duckdb-mcp-containment` in `k8s/schmidtdse-networkpolicy.yaml` and `duckdb-mcp-proxy-containment` in `k8s/schmidtdse-proxy.yaml` (SchmidtDSE/geo-query#656). Until then every query times out.
2. **Password.** Create the Secret with a generated password. The command prints the password once, and only its hash is stored.

   ```sh
   PP=$(python3 -c "import secrets; print(secrets.token_urlsafe(12))")
   kubectl create secret generic nature-policy-private-htpasswd -n schmidtdse \
     --from-literal=htpasswd="partner:$(openssl passwd -apr1 "$PP")" \
     --dry-run=client -o yaml | kubectl apply -f -
   echo "$PP"
   ```

## Deployment

The pod clones `main`, so merge first.

```sh
kubectl apply -f k8s/private/
kubectl rollout status deployment/nature-policy-private -n schmidtdse
```

After a change to `app/` or `landing/` is merged, restart `deployment/nature-policy-private`. To change the password, run the command above again and restart. Everyone shares the password, so removing one person means changing it for all.

## Checks before partner data

- Without the password, `/`, `/screen/layers-input.json`, `/api/mcp`, `/tiles/` and `/exports/` return 401. `/health` returns 200. `/api/uploads` and `/api/llm/` return 404 with or without it.
- A wrong password returns 401.
- With the password, the example plots fill every tab, and the browser sends no request to the public site.
- A query on `s3://private-wallacea` is refused, here and on the public site.
- The site has its own query token and private store, and an exported file's link starts with `https://nature-policy-private.nrp-nautilus.io/exports/nature-policy-private/`.
