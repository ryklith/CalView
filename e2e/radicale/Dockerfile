FROM python:3.13-alpine
RUN pip install --no-cache-dir radicale==3.9.2
COPY config rights users /etc/radicale/
EXPOSE 5232
CMD ["radicale", "--config", "/etc/radicale/config"]
