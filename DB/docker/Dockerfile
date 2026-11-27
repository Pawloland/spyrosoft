FROM postgres:18.7-alpine3.24

# Define the build argument
ARG POSTGRES_DB

ENV PG_CRON_VERSION=1.6.8
ENV PLDEBUGGER_VERSION=1.10

RUN apk add --no-cache --virtual .build-deps build-base clang-dev clang21 llvm21 ca-certificates openssl openssl-dev krb5-dev tar \
    # install pg_cron \
    && wget -O /pg_cron.tgz https://github.com/citusdata/pg_cron/archive/refs/tags/v$PG_CRON_VERSION.tar.gz \
    && tar xvzf /pg_cron.tgz \
    && cd pg_cron-$PG_CRON_VERSION \
    && make \
    && make install \
    && cd ..\
    && rm -rf pg_cron.tgz \
    && rm -rf pg_cron-* \
    # build pldebugger \
    && wget -O /pldebugger.tgz https://github.com/EnterpriseDB/pldebugger/archive/refs/tags/v$PLDEBUGGER_VERSION.tar.gz  \
    && tar xvzf /pldebugger.tgz \
    && cd pldebugger-$PLDEBUGGER_VERSION \
    && USE_PGXS=1 make  \
    && USE_PGXS=1 make install \
    && cd ..\
    && rm -rf pldebugger.tgz \
    && rm -rf pldebugger-* \
    && apk del .build-deps

# https://stackoverflow.com/questions/78154884
# set up pg_cron and pldebugger
RUN echo "shared_preload_libraries = 'pg_cron,plugin_debugger'" >> /usr/local/share/postgresql/postgresql.conf.sample
# The bolow line will cause a Fatal error on first startup at db init time, because the database is not yet created.
# It is fine, after init it will work, without any manual intervention needed.
RUN echo "cron.database_name = '${POSTGRES_DB}'" >> /usr/local/share/postgresql/postgresql.conf.sample

CMD ["postgres", "-c", "config_file=/usr/local/share/postgresql/postgresql.conf.sample"]

RUN mkdir -p /docker-entrypoint-initdb.d