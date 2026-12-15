# Security

## Problems in this project

Report a security problem in the site or the scripts, or personal data that should not be in the catalog, through a [private report](https://github.com/Riigi-Tugiteenuste-Keskus/estonia-public-ai-catalog/security/advisories/new). Please do not open a public issue about it.

The site is static. It sets no cookies, loads nothing from other hosts and stores no data about visitors. GitHub hosts it and processes requests under its own [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

The scripts that check links and MCP servers send requests only to public addresses. They resolve every name first. The link check follows redirects one by one, and the MCP check follows none. A site that gives another answer to the request than to the check before it can still get past this, so do not run them in a network with services that trust every request from inside.

Only the latest version on the main branch is maintained.

## Problems in listed services

The catalog only describes the services. Report a vulnerability in a service to its owner. The incident response team [CERT-EE](https://www.ria.ee/en/cyber-security/handling-cyber-incidents-cert-ee) handles cyber incidents in Estonia.

## Using community MCP servers

An MCP server can read what your AI client sends to it, and some servers can change data. Read the source code and the access notes of an entry before you connect a server that is not run by the data owner. The [catalog page](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=mcp) can show only the servers that read data and change nothing, or the ones that can run on your own server.
