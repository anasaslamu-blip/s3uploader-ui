import React, {useState, useRef, useEffect} from 'react';
import {useLocation, useNavigate, Routes, Route} from 'react-router-dom';
import '@aws-amplify/ui-react/styles.css';
import './App.css';
import {
    AppLayout,
    ContentLayout,
    SideNavigation,
    Header,
    SpaceBetween,
    Link,
    Button,
    Alert,
    ProgressBar,
    FormField,
    TokenGroup,
    Container,
    TopNavigation,
    Input,
    Form,
    Table,
    Box,
    StatusIndicator
} from "@cloudscape-design/components";
import { Amplify } from 'aws-amplify';
import { uploadData, list, remove } from 'aws-amplify/storage';
import { signOut, fetchAuthSession } from 'aws-amplify/auth';
import { Authenticator, useAuthenticator } from '@aws-amplify/ui-react';

import outputs from '../amplify_outputs.json';

Amplify.configure(outputs);

const ADMIN_API_URL = (outputs as any)?.custom?.adminApiUrl || '';

const appLayoutLabels = {
    navigation: 'Side navigation',
    navigationToggle: 'Open side navigation',
    navigationClose: 'Close side navigation',
    notifications: 'Notifications',
    tools: 'Help panel',
    toolsToggle: 'Open help panel',
    toolsClose: 'Close help panel'
};

const ServiceNavigation = ({ isAdmin }) => {
    const location = useLocation();
    let navigate = useNavigate();

    function onFollowHandler(event) {
        if (!event.detail.external) {
            event.preventDefault();
            navigate(event.detail.href);
        }
    }

    const items = [
        {type: "link", text: "Upload", href: "/"},
        ...(isAdmin ? [{type: "link", text: "Admin", href: "/admin"}] : []),
        {type: "divider"},
        {
            type: "link",
            text: "AWS Solutions Architect",
            href: "https://workshops.aws",
            external: true
        }
    ];

    return (
        <SideNavigation
            activeHref={location.pathname}
            header={{href: "/", text: "S3 Object Uploader"}}
            onFollow={onFollowHandler}
            items={items}
        />
    );
}

function formatBytes(a, b = 2, k = 1024) {
    let d = Math.floor(Math.log(a) / Math.log(k));
    return 0 === a ? "0 Bytes" : parseFloat((a / Math.pow(k, d)).toFixed(Math.max(0, b))) + " " + ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"][d];
}

const Content = () => {
    const hiddenFileInput = useRef(null);
    const [visibleAlert, setVisibleAlert] = useState(false);
    const [uploadList, setUploadList] = useState([]);
    const [fileList, setFileList] = useState([]);
    const [historyList, setHistoryList] = useState([]);
    const [historyCount, setHistoryCount] = useState(0);

    const handleClick = () => {
        hiddenFileInput.current.value = "";
        hiddenFileInput.current.click();
    };

    const handleChange = e => {
        e.preventDefault();
        let i, tempUploadList = [];
        for (i = 0; i < e.target.files.length; i++) {
            tempUploadList.push({
                label: e.target.files[i].name,
                labelTag: formatBytes(e.target.files[i].size),
                description: 'File type: ' + e.target.files[i].type,
                icon: 'file',
                id: i
            })
        }
        setUploadList(tempUploadList);
        setFileList(e.target.files);
    };

    function progressBarFactory(fileObject) {
        let localHistory = historyList;
        const id = localHistory.length;
        localHistory.push({
            id: id,
            percentage: 0,
            filename: fileObject.name,
            filetype: fileObject.type,
            filesize: formatBytes(fileObject.size),
            status: 'in-progress'
        });
        setHistoryList(localHistory);
        return (progress) => {
            let tempHistory = historyList.slice();
            const percentage = Math.round((progress.transferredBytes / progress.totalBytes) * 100);
            tempHistory[id].percentage = percentage;
            if (percentage === 100) {
                tempHistory[id]['status'] = 'success';
            }
            setHistoryList(tempHistory);
        };
    }

    const handleUpload = () => {
        if (uploadList.length === 0) {
            setVisibleAlert(true);
        } else {
            console.log('Uploading files to S3');
            let i, progressBar = [], uploadCompleted = [];
            for (i = 0; i < uploadList.length; i++) {
                const id = uploadList[i].id;
                progressBar.push(progressBarFactory(fileList[id]));
                setHistoryCount(historyCount + 1);
                const uploadTask = uploadData({
                    key: fileList[id].name,
                    data: fileList[id],
                    options: {
                        accessLevel: 'protected',
                        onProgress: progressBar[i]
                    }
                });
                uploadCompleted.push(
                    uploadTask.result.then(result => {
                        console.log(`Completed the upload of ${result.key}`);
                    })
                );
            }
            Promise.all(uploadCompleted)
                .then(() => setUploadList([]));
        }
    }

    const handleDismiss = (itemIndex) => {
        setUploadList([
            ...uploadList.slice(0, itemIndex),
            ...uploadList.slice(itemIndex + 1)
        ]);
    };

    const List = ({list}) => (
        <>
            {list.map((item) => (
                <ProgressBar
                    key={item.id}
                    status={item.status}
                    value={item.percentage}
                    variant="standalone"
                    additionalInfo={item.filesize}
                    description={item.filetype}
                    label={item.filename}
                />
            ))}
        </>
    );

    return (
        <ContentLayout
            header={
                <SpaceBetween size="m">
                    <Header
                        variant="h1"
                        info={<Link>Info</Link>}
                        description="Web application to upload files to S3"
                    >
                        Application
                    </Header>
                </SpaceBetween>
            }
        >
        <SpaceBetween size="l">
            <Container
                header={
                    <Header variant="h2">
                        Upload multiple objects to S3
                    </Header>
                }
            >
                <div>
                    {visibleAlert &&
                        <Alert
                            onDismiss={() => setVisibleAlert(false)}
                            dismissAriaLabel="Close alert"
                            dismissible
                            type="error"
                            header="No files selected"
                        >
                            You must select the files that you want to upload.
                        </Alert>
                    }
                    <FormField
                        label='Object Upload'
                        description='Click on the Open button and select the files that you want to upload'
                    />
                    <SpaceBetween direction="horizontal" size="xs">
                        <Button onClick={handleClick} iconAlign="left" iconName="upload">
                            Choose file[s]
                        </Button>
                        <input
                            type="file"
                            ref={hiddenFileInput}
                            onChange={handleChange}
                            style={{display: 'none'}}
                            multiple
                        />
                        <Button variant="primary" onClick={handleUpload}>Upload</Button>
                    </SpaceBetween>
                    <TokenGroup
                        onDismiss={({detail: {itemIndex}}) => handleDismiss(itemIndex)}
                        items={uploadList}
                        alignment="vertical"
                        limit={10}
                    />
                </div>
            </Container>
            <Container header={<Header variant="h2">History</Header>}>
                <List list={historyList}/>
            </Container>
        </SpaceBetween>
        </ContentLayout>
    );
};

const AdminContent = () => {
    const [users, setUsers] = useState([]);
    const [files, setFiles] = useState([]);
    const [newEmail, setNewEmail] = useState('');
    const [newName, setNewName] = useState('');
    const [createError, setCreateError] = useState('');
    const [createSuccess, setCreateSuccess] = useState('');
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [loadingFiles, setLoadingFiles] = useState(false);
    const [creating, setCreating] = useState(false);

    const loadFiles = async () => {
        setLoadingFiles(true);
        try {
            // List all files under protected/ prefix (admin access)
            const result = await list({
                prefix: 'protected/',
                options: { accessLevel: 'guest' }
            });
            setFiles(result.items || []);
        } catch (err) {
            console.error('Error listing files:', err);
        } finally {
            setLoadingFiles(false);
        }
    };

    const handleDeleteFile = async (key) => {
        try {
            await remove({ key, options: { accessLevel: 'guest' } });
            setFiles(files.filter(f => f.key !== key));
        } catch (err) {
            console.error('Error deleting file:', err);
        }
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        if (!newEmail || !newName) return;
        setCreating(true);
        setCreateError('');
        setCreateSuccess('');
        try {
            const session = await fetchAuthSession();
            const token = session.tokens?.idToken?.toString();
            const response = await fetch(`${ADMIN_API_URL}api/admin/create-user`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': token
                },
                body: JSON.stringify({ email: newEmail, name: newName })
            });
            if (!response.ok) throw new Error(await response.text());
            setCreateSuccess(`User ${newEmail} created. They will receive a temporary password via email.`);
            setNewEmail('');
            setNewName('');
        } catch (err) {
            setCreateError(err.message || 'Failed to create user');
        } finally {
            setCreating(false);
        }
    };

    useEffect(() => {
        loadFiles();
    }, []);

    return (
        <ContentLayout
            header={
                <Header variant="h1" description="Manage users and files">
                    Admin Panel
                </Header>
            }
        >
            <SpaceBetween size="l">
                {/* Create User */}
                <Container header={<Header variant="h2">Create User</Header>}>
                    <Form
                        actions={
                            <Button variant="primary" onClick={handleCreateUser} loading={creating}>
                                Create User
                            </Button>
                        }
                    >
                        <SpaceBetween size="m">
                            {createError && (
                                <Alert type="error" dismissible onDismiss={() => setCreateError('')}>
                                    {createError}
                                </Alert>
                            )}
                            {createSuccess && (
                                <Alert type="success" dismissible onDismiss={() => setCreateSuccess('')}>
                                    {createSuccess}
                                </Alert>
                            )}
                            <FormField label="Full Name">
                                <Input
                                    value={newName}
                                    onChange={({detail}) => setNewName(detail.value)}
                                    placeholder="[name]"
                                />
                            </FormField>
                            <FormField label="Email Address">
                                <Input
                                    value={newEmail}
                                    onChange={({detail}) => setNewEmail(detail.value)}
                                    placeholder="[email]"
                                    type="email"
                                />
                            </FormField>
                        </SpaceBetween>
                    </Form>
                </Container>

                {/* All Files */}
                <Container
                    header={
                        <Header
                            variant="h2"
                            actions={<Button onClick={loadFiles} loading={loadingFiles}>Refresh</Button>}
                        >
                            All Uploaded Files
                        </Header>
                    }
                >
                    <Table
                        loading={loadingFiles}
                        items={files}
                        columnDefinitions={[
                            {
                                id: 'key',
                                header: 'File Path',
                                cell: item => item.key
                            },
                            {
                                id: 'size',
                                header: 'Size',
                                cell: item => formatBytes(item.size || 0)
                            },
                            {
                                id: 'lastModified',
                                header: 'Last Modified',
                                cell: item => item.lastModified ? new Date(item.lastModified).toLocaleString() : '-'
                            },
                            {
                                id: 'actions',
                                header: 'Actions',
                                cell: item => (
                                    <Button
                                        variant="link"
                                        onClick={() => handleDeleteFile(item.key)}
                                    >
                                        Delete
                                    </Button>
                                )
                            }
                        ]}
                        empty={
                            <Box textAlign="center" color="inherit">
                                <b>No files found</b>
                            </Box>
                        }
                    />
                </Container>
            </SpaceBetween>
        </ContentLayout>
    );
};

function AppContent() {
    const { user } = useAuthenticator((context) => [context.user]);
    const [navigationOpen, setNavigationOpen] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        fetchAuthSession().then(session => {
            const groups = session.tokens?.idToken?.payload?.['cognito:groups'] || [];
            setIsAdmin(groups.includes('admin'));
        });
    }, [user]);

    const navbarItemClick = e => {
        if (e.detail.id === 'signout') {
            signOut().then(() => {
                window.location.reload();
            });
        }
    }

    return (
        <>
            <div id="navbar" style={{fontSize: 'body-l !important', position: 'sticky', top: 0, zIndex: 1002}}>
                <TopNavigation
                    identity={{
                        href: "#",
                        title: "S3 Object Upload Tool",
                        logo: {
                            src:
                                "data:image/svg+xml;base64,//48AD8AeABtAGwAIAB2AGUAcgBzAGkAbwBuAD0AIgAxAC4AMAAiACAAZQBuAGMAbwBkAGkAbgBnAD0AIgB1AHQAZgAtADEANgAiAD8APgANAAoAPAAhAC0ALQAgAEcAZQBuAGUAcgBhAHQAbwByADoAIABBAGQAbwBiAGUAIABJAGwAbAB1AHMAdAByAGEAdABvAHIAIAAxADQALgAwAC4AMAAiAC4AIABTAFYARwAgAEUAeABwAG8AcgB0ACAAUABsAHUAZwAtAEkAbgAgAC4AIABTAFYARwAgAFYAZQByAHMAaQBvAG4AOgAgADYALgAwADAAIABCAHUAaQBsAGQAIAA0ADMAMwA2ADMAKQAAIABSAC0ALQA+AA0ACgA8ACEARABPAEMAVABZAFAARQAgAHMAdgBnACAAUABVAEIATABJAEMAIAAiAC0ALwAvAFcAMwBDAC8ALwBEAFQARAAgAFMAVgBHACAAMQAuADEALwAvAEUATgAiACAAIgBoAHQAdABwADoALwAvAHcAdwB3AC4AdwAzAC4AbwByAGcALwBHAHIAYQBwAGgAaQBjAHMALwBTAFYARwAvADEALgAxAC8ARABUAEQALwBzAHYAZwAxADEALgBkAHQAZAAiAD4ADQAKADwAcwB2AGcAIAB2AGUAcgBzAGkAbwBuAD0AIgAxAC4AMQAiACAAaQBkAD0AIgBMAGEAeQBlAHIAXwAxACIAIAB4AG0AbABuAHMAPQAiAGgAdAB0AHAAOgAvAC8AdwB3AHcALgB3ADMALgBvAHIAZwAvADIAMAAwADAALwBzAHYAZwAiACAAeABtAGwAbgBzADoAeABsAGkAbgBrAD0AIgBoAHQAdABwADoALwAvAHcAdwB3AC4AdwAzAC4AbwByAGcALwAxADkAOQA5AC8AeABsAGkAbgBrACIAIAB4AD0AIgAwAHAAeAAiACAAeQA9ACIAMABwAHgAIgANAAoACQAgAHcAaQBkAHQAaAA9ACIANwAwAHAAeAAiACAAaABlAGkAZwBoAHQAPQAiADcAMABwAHgAIgAgAHYAaQBlAHcAQgBvAHgAPQAiADAAIAAwACAANwAwACAANwAwACIAIABlAG4AYQBiAGwAZQAtAGIAYQBjAGsAZwByAG8AdQBuAGQAPQAiAG4AZQB3ACAAMAAgADAAIAA3ADAAIAA3ADAAIgAgAHgAbQBsADoAcwBwAGEAYwBlAD0AIgBwAHIAZQBzAGUAcgB2AGUAIgA+AA0ACgA8AGcAPgANAAoACQA8AGcAPgANAAoACQAJADwAZwA+AA0ACgAJAAkACQA8AGcAPgANAAoACQAJAAkACQA8AHAAYQB0AGgAIABmAGkAbABsAC0AcgB1AGwAZQA9ACIAZQB2AGUAbgBvAGQAZAAiACAAYwBsAGkAcAAtAHIAdQBsAGUAPQAiAGUAdgBlAG4AbwBkAGQAIgAgAGYAaQBsAGwAPQAiACMAMQA0ADYARQBCADQAIgAgAGQAPQAiAE0ANgAzAC4AOQA1ACwAMQA1AC4ANwA4ADYAYwAwACwANAAuADAAMAA2AC0AMQAyAC4AOQA2ADMALAA3AC4AMgAzADgALQAyADgALgA5ADQAOQAsADcALgAyADMAOAANAAoACQAJAAkACQAJAGMALQAxADUALgA5ADgAOAAsADAALQAyADgALgA5ADUAMQAtADMALgAyADMAMgAtADIAOAAuADkANQAxAC0ANwAuADIAMwA4AGwAOQAuADYANQAsADQAMwAuADgAMwA5AGMAMAAsADIALgA2ADcAMgAsADgALgA2ADMANwAsADQALgA4ADIANgAsADEAOQAuADMAMAAxACwANAAuADgAMgA2AGMAMQAwAC4ANgA2ADIALAAwACwAMQA5AC4AMgA5ADkALQAyAC4AMQA1ADQALAAxADkALgAyADkAOQAtADQALgA4ADIANgBsADAALAAwAA0ACgAJAAkACQAJAAkATAA2ADMALgA5ADUALAAxADUALgA3ADgANgB6ACIALwA+AA0ACgAJAAkACQA8AC8AZwA+AA0ACgAJAAkACQA8AGcAPgANAAoACQAJAAkACQA8AHAAYQB0AGgAIABmAGkAbABsAC0AcgB1AGwAZQA9ACIAZQB2AGUAbgBvAGQAZAAiACAAYwBsAGkAcAAtAHIAdQBsAGUAPQAiAGUAdgBlAG4AbwBkAGQAIgAgAGYAaQBsAGwAPQAiACMAMQA0ADYARQBCADQAIgAgAGQAPQAiAE0ANgAzAC4AOQA1ACwAMQAyAC4ANwA4ADYAYwAwAC0ANAAuADAAMAA0AC0AMQAyAC4AOQA2ADMALQA3AC4AMgAzADcALQAyADgALgA5ADQAOQAtADcALgAyADMANwANAAoACQAJAAkACQAJAGMALQAxADUALgA5ADgAOAAsADAALQAyADgALgA5ADUAMQAsADMALgAyADMAMwAtADIAOAAuADkANQAxACwANwAuADIAMwA3AGMAMAAsADQALgAwADAANgAsADEAMgAuADkANgAzACwANwAuADIAMwA4ACwAMgA4AC4AOQA1ADEALAA3AC4AMgAzADgAQwA1ADAALgA5ADgANwAsADIAMAAuADAAMgA0ACwANgAzAC4AOQA1ACwAMQA2AC4ANwA5ADIALAA2ADMALgA5ADUALAAxADIALgA3ADgANgBMADYAMwAuADkANQAsADEAMgAuADcAOAA2AA0ACgAJAAkACQAJAAkAegAiAC8APgANAAoACQAJAAkAPAAvAGcAPgANAAoACQAJADwALwBnAD4ADQAKAAkAPAAvAGcAPgANAAoAPAAvAGcAPgANAAoAPAAvAHMAdgBnAD4ADQAKAA==",
                            alt: "S3 Object Upload tool"
                        }
                    }}
                    utilities={[
                        {
                            type: "button",
                            text: "AWS",
                            href: "https://aws.amazon.com/",
                            external: true,
                            externalIconAriaLabel: " (opens in a new tab)"
                        },
                        {
                            type: "menu-dropdown",
                            text: user?.username || user?.signInDetails?.loginId || 'User',
                            description: user?.signInDetails?.loginId || '',
                            iconName: "user-profile",
                            onItemClick: navbarItemClick,
                            items: [
                                {id: "profile", text: "Profile"},
                                {id: "preferences", text: "Preferences"},
                                {id: "security", text: "Security"},
                                {
                                    id: "feedback",
                                    text: "Feedback",
                                    href: "#",
                                    external: true,
                                    externalIconAriaLabel: " (opens in new tab)"
                                },
                                {id: "signout", text: "Sign out"}
                            ]
                        }
                    ]}
                    i18nStrings={{
                        searchIconAriaLabel: "Search",
                        searchDismissIconAriaLabel: "Close search",
                        overflowMenuTriggerText: "More"
                    }}
                />
            </div>
            <AppLayout
                content={
                    <Routes>
                        <Route path="/" element={<Content/>} />
                        {isAdmin && <Route path="/admin" element={<AdminContent/>} />}
                    </Routes>
                }
                headerSelector='#navbar'
                navigation={<ServiceNavigation isAdmin={isAdmin}/>}
                navigationOpen={navigationOpen}
                onNavigationChange={({detail}) => setNavigationOpen(detail.open)}
                ariaLabels={appLayoutLabels}
            />
        </>
    );
}

function App() {
    return (
        <Authenticator>
            <AppContent />
        </Authenticator>
    );
}

export default App;
