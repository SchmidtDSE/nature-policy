# Partner flavour

These manifests serve the landing page and the app behind Google sign-in at https://nature-policy-wallacea.nrp-nautilus.io, in the `schmidtdse` namespace. The site is not deployed yet. The first version holds no partner data, so that the sign-in can be checked first. The design is under "Partner flavour" in `plan.md`.

```
ingress  ->  nature-policy-wallacea-auth (oauth2-proxy)  ->  nature-policy-wallacea (nginx)
```

| File | Contents |
|---|---|
| `auth.yaml` | The sign-in proxy, its Service and the Ingress |
| `site.yaml` | The site, its Service, its nginx configuration and the NetworkPolicy that admits only the sign-in proxy |

## Differences from the public site

- **Chat:** it is off. `config.json` names no model service, and `/api/llm/` answers 404.
- **Uploads:** they are not stored. `/api/uploads` answers 404, and an uploaded file stays in the page. The pod replaces the app's statements that files are stored when it starts, and does not start if one remains, so a change to that wording in `app/` needs a matching change in `site.yaml`. The layer panel reports that the upload failed, although the report runs on the file.
- **Queries:** the app's query address is rewritten to this site's own `/api/mcp`. The pod does not start if a page still names the public site's.
- **Cross-origin requests:** they are not allowed.

## Prerequisites

1. **Query server access.** The query server and its proxy admit named apps only. `nature-policy-wallacea` has to be added in SchmidtDSE/geo-query to `duckdb-mcp-containment` in `k8s/schmidtdse-networkpolicy.yaml` and `duckdb-mcp-proxy-containment` in `k8s/schmidtdse-proxy.yaml` (SchmidtDSE/geo-query#656). Until then every query times out.
2. **Google OAuth client.** Create a client of type Web application at https://console.cloud.google.com/apis/credentials, with the redirect URI `https://nature-policy-wallacea.nrp-nautilus.io/oauth2/callback`.
3. **Secret.** Put the allowed addresses in a file outside this repository, one per line and with no comments, and create the Secret:

   ```sh
   kubectl create secret generic nature-policy-wallacea-auth -n schmidtdse \
     --from-literal=client-id='<client id>' \
     --from-literal=client-secret='<client secret>' \
     --from-literal=cookie-secret="$(python3 -c 'import base64, os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())')" \
     --from-file=emails.txt=<path to the address file>
   ```

## Deployment

The pod clones `main`, so merge first.

```sh
kubectl apply -f k8s/wallacea/
kubectl rollout status deployment/nature-policy-wallacea -n schmidtdse
kubectl rollout status deployment/nature-policy-wallacea-auth -n schmidtdse
```

After a change to `app/` or `landing/` is merged, restart `deployment/nature-policy-wallacea`. After a change to the allowed addresses, restart `deployment/nature-policy-wallacea-auth`. Removing an address ends that person's access when the proxy restarts. A new cookie secret signs everyone out.

## Checks before partner data

- Signed out, `/` and `/screen/layers-input.json` return the sign-in page, and `/api/mcp`, `/api/uploads` and `/tiles/` return 401.
- An address that is not on the list is refused after Google sign-in.
- From another pod in the namespace, `http://nature-policy-wallacea/` times out.
- Signed in, the example plots fill every tab, and the browser sends no request to the public site.
- A query on `s3://private-wallacea` is refused, here and on the public site.
