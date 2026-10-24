ARG BASE_IMAGE=debian:12-slim
FROM ${BASE_IMAGE}
RUN apt-get update && apt-get install -y --no-install-recommends openssh-server iproute2 python3 sudo \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /bin/bash inspector \
    && echo 'inspector:inspector-test-only' | chpasswd \
    && usermod -aG sudo inspector \
    && mkdir -p /run/sshd
COPY start.sh /start.sh
EXPOSE 22
CMD ["sh", "/start.sh"]
