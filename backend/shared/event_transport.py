"""Internal event transport; receiver must acknowledge committed work."""
import httpx


class EventTransport:
    def __init__(self, discovery, credentials):
        self.discovery = discovery
        self.credentials = credentials

    def __call__(self, subscriber, event):
        try:
            endpoint = self.discovery.resolve(subscriber)
            token = self.credentials[endpoint.generation]
            with httpx.Client(timeout=3, trust_env=False, follow_redirects=False) as client:
                response = client.post(endpoint.url + "/internal/events", json=event,
                    headers={"Authorization": "Bearer " + token})
                return response.status_code == 200 and response.json() == {
                    "event_id": event["id"], "committed": True}
        except (KeyError, httpx.HTTPError, ValueError):
            return False
