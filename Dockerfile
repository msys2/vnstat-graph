FROM docker.io/library/nginx:stable-alpine

RUN apk add --no-cache bash supercronic tini vnstat \
    && install -d -o 65534 -g 65534 /srv/dashboard-data /var/cache/nginx

COPY app/ /srv/dashboard/
COPY container/nginx.conf /etc/nginx/nginx.conf
COPY container/crontab /etc/dashboard/crontab
COPY --chmod=755 container/start.sh container/export.sh /usr/local/bin/
COPY LICENSES/ /usr/share/licenses/vnstat-graph/

USER 65534:65534
EXPOSE 8160
STOPSIGNAL SIGTERM
ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/start.sh"]
